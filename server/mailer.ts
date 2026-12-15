import fs from 'node:fs'
import nodemailer from 'nodemailer'
import { serverConfig } from './config.ts'
import { db } from './db.ts'

export interface EmailAttachment {
  filename: string
  path: string
  contentType?: string
}

export interface EmailMessage {
  to: string
  replyTo?: string
  subject: string
  html: string
  text: string
  attachments?: EmailAttachment[]
}

export interface SentMailRecord {
  to: string
  replyTo?: string
  subject: string
  html: string
  text: string
  attachmentsCount: number
  messageId: string
  provider: string
  sentAt: string
}

export interface MailDispatchResult {
  ok: boolean
  provider: string
  companyEmailSent: boolean
  acknowledgementSent: boolean
  companyMessageId: string
  error?: string
  code?: 'EMAIL_NOT_CONFIGURED' | 'EMAIL_DELIVERY_FAILED'
}

export interface MailTransportHook {
  send: (msg: EmailMessage) => Promise<{ messageId: string }>
  providerName?: string
}

let customTransportHook: MailTransportHook | null = null
const memoryMailbox: SentMailRecord[] = []

export function setMailTransportForTesting(hook: MailTransportHook | null) {
  customTransportHook = hook
}

export function getMemoryMailbox(): SentMailRecord[] {
  return [...memoryMailbox]
}

export function clearMemoryMailbox() {
  memoryMailbox.length = 0
}

export function isEmailDeliveryConfigured(): boolean {
  if (customTransportHook) return true
  if (serverConfig.mailMode === 'memory') return true
  if (serverConfig.resendApiKey) return true
  if (serverConfig.smtpHost && serverConfig.smtpUser && serverConfig.smtpPass) return true
  return false
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatFromHeader(): string {
  return `${serverConfig.emailFromName} <${serverConfig.emailFromAddress}>`
}

async function sendViaResend(msg: EmailMessage): Promise<{ messageId: string }> {
  const attachments = (msg.attachments ?? [])
    .filter((a) => fs.existsSync(a.path))
    .map((a) => ({
      filename: a.filename,
      content: fs.readFileSync(a.path).toString('base64'),
    }))

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${serverConfig.resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: formatFromHeader(),
      to: [msg.to],
      ...(msg.replyTo ? { reply_to: msg.replyTo } : {}),
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
      ...(attachments.length > 0 ? { attachments } : {}),
    }),
  })

  const data = (await response.json().catch(() => ({}))) as { id?: string; message?: string }
  if (!response.ok || !data.id) {
    throw new Error(data.message || `Resend delivery failed (${response.status})`)
  }
  return { messageId: data.id }
}

async function sendViaSmtp(msg: EmailMessage): Promise<{ messageId: string }> {
  const transporter = nodemailer.createTransport({
    host: serverConfig.smtpHost,
    port: serverConfig.smtpPort,
    secure: serverConfig.smtpSecure,
    auth: {
      user: serverConfig.smtpUser,
      pass: serverConfig.smtpPass,
    },
  })

  const info = await transporter.sendMail({
    from: formatFromHeader(),
    to: msg.to,
    replyTo: msg.replyTo,
    subject: msg.subject,
    html: msg.html,
    text: msg.text,
    attachments: (msg.attachments ?? [])
      .filter((a) => fs.existsSync(a.path))
      .map((a) => ({
        filename: a.filename,
        path: a.path,
        contentType: a.contentType,
      })),
  })

  return { messageId: info.messageId || `smtp-${Date.now()}` }
}

async function deliverMessage(msg: EmailMessage): Promise<{ messageId: string; provider: string }> {
  if (customTransportHook) {
    const res = await customTransportHook.send(msg)
    const provider = customTransportHook.providerName || 'test-hook'
    memoryMailbox.push({
      to: msg.to,
      replyTo: msg.replyTo,
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
      attachmentsCount: msg.attachments?.length ?? 0,
      messageId: res.messageId,
      provider,
      sentAt: new Date().toISOString(),
    })
    return { messageId: res.messageId, provider }
  }

  if (serverConfig.mailMode === 'memory') {
    const messageId = `mem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    memoryMailbox.push({
      to: msg.to,
      replyTo: msg.replyTo,
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
      attachmentsCount: msg.attachments?.length ?? 0,
      messageId,
      provider: 'memory',
      sentAt: new Date().toISOString(),
    })
    return { messageId, provider: 'memory' }
  }

  if (serverConfig.resendApiKey) {
    const res = await sendViaResend(msg)
    return { messageId: res.messageId, provider: 'resend' }
  }

  if (serverConfig.smtpHost && serverConfig.smtpUser && serverConfig.smtpPass) {
    const res = await sendViaSmtp(msg)
    return { messageId: res.messageId, provider: 'smtp' }
  }

  throw new Error('EMAIL_NOT_CONFIGURED')
}

function logEmailDelivery(params: {
  submissionType: string
  submissionId: number
  recipientType: 'company' | 'acknowledgement'
  subject: string
  provider: string
  status: 'sent' | 'failed'
  messageId?: string
  errorMessage?: string
}) {
  try {
    db.prepare(
      `INSERT INTO email_delivery_logs (submission_type, submission_id, recipient_type, subject, provider, status, message_id, error_message)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      params.submissionType,
      params.submissionId,
      params.recipientType,
      params.subject,
      params.provider,
      params.status,
      params.messageId ?? '',
      (params.errorMessage ?? '').slice(0, 400),
    )
  } catch {
    // Logging should never crash request flow
  }
}

function renderBrandedShell(options: {
  eyebrow: string
  title: string
  intro: string
  rows: Array<{ label: string; value: string }>
  bodyHeading?: string
  bodyText?: string
  footerNote: string
}): string {
  const rowsHtml = options.rows
    .filter((r) => r.value.trim().length > 0)
    .map(
      (r) => `
      <tr>
        <td style="padding:10px 14px;border-bottom:1px solid #E2E6EE;font-family:'IBM Plex Mono',monospace,sans-serif;font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#43485E;width:180px;vertical-align:top;">${escapeHtml(r.label)}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #E2E6EE;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:14px;color:#141729;line-height:1.5;">${escapeHtml(r.value)}</td>
      </tr>`,
    )
    .join('')

  const bodyBlock = options.bodyText
    ? `
      <div style="margin-top:20px;padding:16px 18px;background:#F5F2EA;border-left:3px solid #3457D5;border-radius:6px;">
        ${options.bodyHeading ? `<div style="font-family:'IBM Plex Mono',monospace,sans-serif;font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#1C399E;margin-bottom:8px;">${escapeHtml(options.bodyHeading)}</div>` : ''}
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:14px;line-height:1.65;color:#141729;white-space:pre-wrap;">${escapeHtml(options.bodyText)}</div>
      </div>`
    : ''

  return `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px 12px;background:#E7EAEE;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#141729;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:0 auto;background:#FFFFFF;border:1px solid #C8CED8;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="background:#0B0D1B;padding:22px 26px;border-bottom:3px solid #3457D5;">
        <div style="font-family:'IBM Plex Mono',monospace,sans-serif;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#B89B72;margin-bottom:6px;">${escapeHtml(options.eyebrow)}</div>
        <div style="font-size:20px;font-weight:700;color:#FAF9F6;letter-spacing:-0.01em;">${escapeHtml(options.title)}</div>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 26px;">
        <p style="margin:0 0 18px;font-size:14.5px;line-height:1.6;color:#43485E;">${escapeHtml(options.intro)}</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border:1px solid #E2E6EE;border-radius:8px;">
          ${rowsHtml}
        </table>
        ${bodyBlock}
      </td>
    </tr>
    <tr>
      <td style="padding:16px 26px;background:#FAF9F6;border-top:1px solid #E2E6EE;font-size:12px;line-height:1.5;color:#666C80;">
        ${escapeHtml(options.footerNote)}
      </td>
    </tr>
  </table>
</body>
</html>`
}

async function dispatchSubmissionAndAck(params: {
  submissionType: 'enquiry' | 'career_application' | 'collaboration' | 'academy_launch_interest' | 'impact_interest'
  submissionId: number
  companyEmail: EmailMessage
  ackEmail: EmailMessage
}): Promise<MailDispatchResult> {
  if (!isEmailDeliveryConfigured()) {
    logEmailDelivery({
      submissionType: params.submissionType,
      submissionId: params.submissionId,
      recipientType: 'company',
      subject: params.companyEmail.subject,
      provider: 'unconfigured',
      status: 'failed',
      errorMessage: 'No SMTP or Resend credentials configured.',
    })
    return {
      ok: false,
      provider: 'unconfigured',
      companyEmailSent: false,
      acknowledgementSent: false,
      companyMessageId: '',
      code: 'EMAIL_NOT_CONFIGURED',
      error: 'Email delivery service is not configured on the server.',
    }
  }

  let providerUsed = 'unknown'
  let companyMessageId = ''
  try {
    const companyRes = await deliverMessage(params.companyEmail)
    providerUsed = companyRes.provider
    companyMessageId = companyRes.messageId
    logEmailDelivery({
      submissionType: params.submissionType,
      submissionId: params.submissionId,
      recipientType: 'company',
      subject: params.companyEmail.subject,
      provider: providerUsed,
      status: 'sent',
      messageId: companyMessageId,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Email delivery failed'
    logEmailDelivery({
      submissionType: params.submissionType,
      submissionId: params.submissionId,
      recipientType: 'company',
      subject: params.companyEmail.subject,
      provider: providerUsed,
      status: 'failed',
      errorMessage: message,
    })
    return {
      ok: false,
      provider: providerUsed,
      companyEmailSent: false,
      acknowledgementSent: false,
      companyMessageId: '',
      code: 'EMAIL_DELIVERY_FAILED',
      error: 'Unable to deliver email notification right now. Please try again shortly.',
    }
  }

  let acknowledgementSent = false
  try {
    const ackRes = await deliverMessage(params.ackEmail)
    acknowledgementSent = true
    logEmailDelivery({
      submissionType: params.submissionType,
      submissionId: params.submissionId,
      recipientType: 'acknowledgement',
      subject: params.ackEmail.subject,
      provider: ackRes.provider,
      status: 'sent',
      messageId: ackRes.messageId,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Acknowledgement email failed'
    logEmailDelivery({
      submissionType: params.submissionType,
      submissionId: params.submissionId,
      recipientType: 'acknowledgement',
      subject: params.ackEmail.subject,
      provider: providerUsed,
      status: 'failed',
      errorMessage: message,
    })
  }

  return {
    ok: true,
    provider: providerUsed,
    companyEmailSent: true,
    acknowledgementSent,
    companyMessageId,
  }
}

export async function sendProjectEnquiryEmails(params: {
  enquiryId: number
  referenceCode: string
  name: string
  email: string
  company: string
  companyWebsite: string
  industry: string
  service: string
  budget: string
  timeline: string
  preferredContact: string
  contactNumber: string
  description: string
  sourcePage: string
  sourceContext: string
  submittedAt: string
}): Promise<MailDispatchResult> {
  const companySubject = `[Zentaro Enquiry] ${params.service} - ${params.company || params.name} (${params.referenceCode})`
  const rows = [
    { label: 'Reference', value: params.referenceCode },
    { label: 'Contact Name', value: params.name },
    { label: 'Work Email', value: params.email },
    { label: 'Company', value: params.company },
    { label: 'Website', value: params.companyWebsite || 'Not provided' },
    { label: 'Industry', value: params.industry || 'Not specified' },
    { label: 'Capability / Service', value: params.service },
    { label: 'Estimated Budget', value: params.budget || 'Not specified' },
    { label: 'Target Timeline', value: params.timeline || 'Not specified' },
    { label: 'Preferred Channel', value: params.preferredContact || 'Email' },
    { label: 'Phone / WhatsApp', value: params.contactNumber || 'Not provided' },
    { label: 'Source Page', value: `${params.sourcePage}${params.sourceContext ? ` (${params.sourceContext})` : ''}` },
    { label: 'Submitted At (UTC)', value: params.submittedAt },
  ]

  const companyHtml = renderBrandedShell({
    eyebrow: 'Zentaro Technologies · Project Enquiry',
    title: `${params.service} Enquiry`,
    intro: `A new project enquiry was submitted on ${serverConfig.canonicalDomain} and recorded under reference ${params.referenceCode}.`,
    rows,
    bodyHeading: 'Project Brief & Requirements',
    bodyText: params.description,
    footerNote: `Zentaro Technologies Internal Notification · Reply directly to ${params.email} or review in the CMS Admin Workspace.`,
  })

  const companyText = [
    `Zentaro Technologies - Project Enquiry (${params.referenceCode})`,
    ...rows.map((r) => `${r.label}: ${r.value}`),
    '',
    'Project Brief:',
    params.description,
  ].join('\n')

  const ackSubject = `We received your enquiry (${params.referenceCode}) | Zentaro Technologies`
  const ackHtml = renderBrandedShell({
    eyebrow: 'Zentaro Technologies · Acknowledgement',
    title: 'Thank you for contacting Zentaro Technologies',
    intro: `Hello ${params.name}, thank you for sharing your project enquiry regarding ${params.service}. Our engineering and strategy team will review your requirements and respond via your preferred channel.`,
    rows: [
      { label: 'Reference Code', value: params.referenceCode },
      { label: 'Selected Capability', value: params.service },
      { label: 'Company', value: params.company },
      { label: 'Preferred Contact', value: params.preferredContact || 'Email' },
      { label: 'Submitted At (UTC)', value: params.submittedAt },
    ],
    footerNote: `Zentaro Technologies · ${serverConfig.canonicalDomain} · This automated confirmation acknowledges receipt of your enquiry.`,
  })

  const ackText = [
    `Hello ${params.name},`,
    '',
    `Thank you for contacting Zentaro Technologies regarding ${params.service}.`,
    `Reference Code: ${params.referenceCode}`,
    `Submitted At (UTC): ${params.submittedAt}`,
    '',
    'Our team will review your brief and follow up shortly.',
    serverConfig.canonicalDomain,
  ].join('\n')

  return dispatchSubmissionAndAck({
    submissionType: 'enquiry',
    submissionId: params.enquiryId,
    companyEmail: {
      to: serverConfig.companyInboxEmail,
      replyTo: params.email,
      subject: companySubject,
      html: companyHtml,
      text: companyText,
    },
    ackEmail: {
      to: params.email,
      subject: ackSubject,
      html: ackHtml,
      text: ackText,
    },
  })
}

export async function sendCareerApplicationEmails(params: {
  applicationId: number
  referenceCode: string
  fullName: string
  email: string
  phone: string
  areaOfInterest: string
  experienceLevel: string
  linkedinUrl: string
  cvFilePath: string
  cvOriginalName: string
  cvMimeType: string
  coverLetter: string
  sourcePage: string
  submittedAt: string
}): Promise<MailDispatchResult> {
  const companySubject = `[Zentaro Careers] Application: ${params.areaOfInterest} (${params.referenceCode})`
  const rows = [
    { label: 'Reference', value: params.referenceCode },
    { label: 'Applicant Name', value: params.fullName },
    { label: 'Email', value: params.email },
    { label: 'Phone', value: params.phone || 'Not provided' },
    { label: 'Position / Area', value: params.areaOfInterest },
    { label: 'Experience Level', value: params.experienceLevel },
    { label: 'LinkedIn / Portfolio', value: params.linkedinUrl || 'Not provided' },
    { label: 'CV / Resume', value: params.cvOriginalName || 'Not attached' },
    { label: 'Source Page', value: params.sourcePage },
    { label: 'Submitted At (UTC)', value: params.submittedAt },
  ]

  const companyHtml = renderBrandedShell({
    eyebrow: 'Zentaro Careers · New Application',
    title: `Application: ${params.areaOfInterest}`,
    intro: `${params.fullName} submitted a career application via ${serverConfig.canonicalDomain}.`,
    rows,
    bodyHeading: 'Cover Letter / Introduction',
    bodyText: params.coverLetter,
    footerNote: 'Confidential Recruitment Record · Review and update application status inside the protected Zentaro CMS.',
  })

  const companyText = [
    `Zentaro Careers - Application (${params.referenceCode})`,
    ...rows.map((r) => `${r.label}: ${r.value}`),
    '',
    'Cover Letter:',
    params.coverLetter,
  ].join('\n')

  const ackSubject = `Application Received (${params.referenceCode}) | Zentaro Careers`
  const ackHtml = renderBrandedShell({
    eyebrow: 'Zentaro Technologies · Careers',
    title: 'Your application has been received',
    intro: `Hello ${params.fullName}, thank you for your interest in building what's next with Zentaro Technologies. We have received your application for ${params.areaOfInterest}.`,
    rows: [
      { label: 'Reference Code', value: params.referenceCode },
      { label: 'Role / Area', value: params.areaOfInterest },
      { label: 'Experience Level', value: params.experienceLevel },
      { label: 'CV Uploaded', value: params.cvOriginalName || 'None' },
      { label: 'Submitted At (UTC)', value: params.submittedAt },
    ],
    footerNote: `Zentaro Technologies · ${serverConfig.canonicalDomain} · Applicant records are reviewed solely by authorised Zentaro personnel.`,
  })

  const ackText = [
    `Hello ${params.fullName},`,
    '',
    `Thank you for applying to Zentaro Technologies (${params.areaOfInterest}).`,
    `Reference Code: ${params.referenceCode}`,
    `Submitted At (UTC): ${params.submittedAt}`,
    '',
    'Our team will review your profile and reach out if there is an alignment.',
    serverConfig.canonicalDomain,
  ].join('\n')

  const attachments: EmailAttachment[] = params.cvFilePath
    ? [{ filename: params.cvOriginalName || 'resume.pdf', path: params.cvFilePath, contentType: params.cvMimeType }]
    : []

  return dispatchSubmissionAndAck({
    submissionType: 'career_application',
    submissionId: params.applicationId,
    companyEmail: {
      to: serverConfig.careersInboxEmail,
      replyTo: params.email,
      subject: companySubject,
      html: companyHtml,
      text: companyText,
      attachments,
    },
    ackEmail: {
      to: params.email,
      subject: ackSubject,
      html: ackHtml,
      text: ackText,
    },
  })
}

export async function sendCollaborationEmails(params: {
  collaborationId: number
  referenceCode: string
  contactName: string
  organisation: string
  businessEmail: string
  category: string
  websiteOrProfile: string
  proposal: string
  sourcePage: string
  submittedAt: string
}): Promise<MailDispatchResult> {
  const companySubject = `[Zentaro Collaboration] Partnership Enquiry: ${params.category} (${params.referenceCode})`
  const rows = [
    { label: 'Reference', value: params.referenceCode },
    { label: 'Contact Name', value: params.contactName },
    { label: 'Organisation', value: params.organisation },
    { label: 'Business Email', value: params.businessEmail },
    { label: 'Collaboration Type', value: params.category },
    { label: 'Website / Profile', value: params.websiteOrProfile || 'Not provided' },
    { label: 'Source Page', value: params.sourcePage },
    { label: 'Submitted At (UTC)', value: params.submittedAt },
  ]

  const companyHtml = renderBrandedShell({
    eyebrow: 'Zentaro Collaborations · Partnership Enquiry',
    title: `${params.category}`,
    intro: `${params.contactName} (${params.organisation}) submitted a collaboration proposal via ${serverConfig.canonicalDomain}.`,
    rows,
    bodyHeading: 'Collaboration Proposal',
    bodyText: params.proposal,
    footerNote: 'Zentaro Technologies Internal Notification · Review and manage collaboration status in the protected CMS.',
  })

  const companyText = [
    `Zentaro Collaborations - Partnership Enquiry (${params.referenceCode})`,
    ...rows.map((r) => `${r.label}: ${r.value}`),
    '',
    'Proposal:',
    params.proposal,
  ].join('\n')

  const ackSubject = `Collaboration Enquiry Received (${params.referenceCode}) | Zentaro Technologies`
  const ackHtml = renderBrandedShell({
    eyebrow: 'Zentaro Technologies · Collaborations',
    title: 'Collaboration enquiry received',
    intro: `Hello ${params.contactName}, thank you for reaching out from ${params.organisation} regarding ${params.category}. Our leadership and partnerships team has received your proposal.`,
    rows: [
      { label: 'Reference Code', value: params.referenceCode },
      { label: 'Collaboration Type', value: params.category },
      { label: 'Organisation', value: params.organisation },
      { label: 'Submitted At (UTC)', value: params.submittedAt },
    ],
    footerNote: `Zentaro Technologies · ${serverConfig.canonicalDomain}`,
  })

  const ackText = [
    `Hello ${params.contactName},`,
    '',
    `Thank you for your collaboration enquiry (${params.category}) with Zentaro Technologies.`,
    `Reference Code: ${params.referenceCode}`,
    `Submitted At (UTC): ${params.submittedAt}`,
    '',
    serverConfig.canonicalDomain,
  ].join('\n')

  return dispatchSubmissionAndAck({
    submissionType: 'collaboration',
    submissionId: params.collaborationId,
    companyEmail: {
      to: serverConfig.collabInboxEmail,
      replyTo: params.businessEmail,
      subject: companySubject,
      html: companyHtml,
      text: companyText,
    },
    ackEmail: {
      to: params.businessEmail,
      subject: ackSubject,
      html: ackHtml,
      text: ackText,
    },
  })
}

export async function sendAcademyLaunchInterestEmails(params: {
  interestId: number
  referenceCode: string
  fullName: string
  email: string
  areaOfInterest: string
  learnerCategory: 'student' | 'professional' | 'organisation'
  consentLaunchUpdates: boolean
  sourcePage: string
  submittedAt: string
}): Promise<MailDispatchResult> {
  const categoryLabel =
    params.learnerCategory === 'student'
      ? 'Student'
      : params.learnerCategory === 'professional'
        ? 'Professional'
        : 'Organisation'

  const companySubject = `[Zentaro Academy] Launch Interest: ${params.areaOfInterest} (${params.referenceCode})`
  const rows = [
    { label: 'Reference', value: params.referenceCode },
    { label: 'Full Name', value: params.fullName },
    { label: 'Email', value: params.email },
    { label: 'Area of Interest', value: params.areaOfInterest },
    { label: 'Learner Category', value: categoryLabel },
    { label: 'Launch Consent', value: params.consentLaunchUpdates ? 'Confirmed' : 'Not granted' },
    { label: 'Source Page', value: params.sourcePage },
    { label: 'Submitted At (UTC)', value: params.submittedAt },
  ]

  const companyHtml = renderBrandedShell({
    eyebrow: 'Zentaro Academy · Pre-Launch Interest',
    title: params.areaOfInterest,
    intro: `${params.fullName} (${categoryLabel}) registered interest for Zentaro Academy launch updates via ${serverConfig.canonicalDomain}.`,
    rows,
    footerNote: 'Zentaro Technologies Internal Notification · Manage Academy launch-interest records in the protected CMS.',
  })

  const companyText = [
    `Zentaro Academy - Launch Interest (${params.referenceCode})`,
    ...rows.map((r) => `${r.label}: ${r.value}`),
  ].join('\n')

  const ackSubject = `Zentaro Academy Launch Updates Confirmed (${params.referenceCode}) | Zentaro Technologies`
  const ackHtml = renderBrandedShell({
    eyebrow: 'Zentaro Academy · Coming Soon',
    title: 'You are on the launch update list',
    intro: `Hello ${params.fullName}, thank you for your interest in Zentaro Academy (${params.areaOfInterest}). Zentaro Academy is currently in its pre-launch stage, and registering interest does not enrol you in any course or create a paid commitment. We will notify you when official syllabuses and launch dates are published.`,
    rows: [
      { label: 'Reference Code', value: params.referenceCode },
      { label: 'Area of Interest', value: params.areaOfInterest },
      { label: 'Learner Category', value: categoryLabel },
      { label: 'Submitted At (UTC)', value: params.submittedAt },
    ],
    footerNote: `Zentaro Technologies · ${serverConfig.canonicalDomain}/academy`,
  })

  const ackText = [
    `Hello ${params.fullName},`,
    '',
    `Thank you for registering for Zentaro Academy launch updates (${params.areaOfInterest}).`,
    'Zentaro Academy is currently Coming Soon. This confirmation is for launch updates only and does not constitute course enrolment.',
    `Reference Code: ${params.referenceCode}`,
    `Submitted At (UTC): ${params.submittedAt}`,
    '',
    `${serverConfig.canonicalDomain}/academy`,
  ].join('\n')

  return dispatchSubmissionAndAck({
    submissionType: 'academy_launch_interest',
    submissionId: params.interestId,
    companyEmail: {
      to: serverConfig.companyInboxEmail,
      replyTo: params.email,
      subject: companySubject,
      html: companyHtml,
      text: companyText,
    },
    ackEmail: {
      to: params.email,
      subject: ackSubject,
      html: ackHtml,
      text: ackText,
    },
  })
}

export async function sendImpactInterestEmails(params: {
  interestId: number
  referenceCode: string
  fullName: string
  email: string
  areaOfInterest: string
  organisation: string
  message: string
  consentUpdates: boolean
  sourcePage: string
  submittedAt: string
}): Promise<MailDispatchResult> {
  const companySubject = `[Zentaro Impact] Stay Connected: ${params.areaOfInterest} (${params.referenceCode})`
  const rows = [
    { label: 'Reference', value: params.referenceCode },
    { label: 'Full Name', value: params.fullName },
    { label: 'Email', value: params.email },
    { label: 'Area of Interest', value: params.areaOfInterest },
    ...(params.organisation ? [{ label: 'Organisation', value: params.organisation }] : []),
    ...(params.message ? [{ label: 'Message', value: params.message }] : []),
    { label: 'Updates Consent', value: params.consentUpdates ? 'Confirmed' : 'Not granted' },
    { label: 'Source Page', value: params.sourcePage },
    { label: 'Submitted At (UTC)', value: params.submittedAt },
  ]

  const companyHtml = renderBrandedShell({
    eyebrow: 'Zentaro Impact · Pre-Launch Enquiry',
    title: params.areaOfInterest,
    intro: `${params.fullName} submitted a Stay Connected enquiry for Zentaro Impact via ${serverConfig.canonicalDomain}.`,
    rows,
    footerNote: 'Zentaro Technologies Internal Notification · Zentaro Impact is currently in its pre-launch planning stage.',
  })

  const companyText = [
    `Zentaro Impact - Stay Connected (${params.referenceCode})`,
    ...rows.map((r) => `${r.label}: ${r.value}`),
  ].join('\n')

  const ackSubject = `Zentaro Impact Stay Connected Confirmation (${params.referenceCode}) | Zentaro Technologies`
  const ackHtml = renderBrandedShell({
    eyebrow: 'Zentaro Impact · Coming Soon',
    title: 'Thank you for staying connected',
    intro: `Hello ${params.fullName}, thank you for connecting with Zentaro Impact regarding ${params.areaOfInterest}. Zentaro Impact is currently in its planning stage, and our community programmes have not yet commenced. Submitting an enquiry does not guarantee participation, and we will share updates responsibly as initiatives take shape.`,
    rows: [
      { label: 'Reference Code', value: params.referenceCode },
      { label: 'Area of Interest', value: params.areaOfInterest },
      ...(params.organisation ? [{ label: 'Organisation', value: params.organisation }] : []),
      { label: 'Submitted At (UTC)', value: params.submittedAt },
    ],
    footerNote: `Zentaro Technologies · ${serverConfig.canonicalDomain}/impact`,
  })

  const ackText = [
    `Hello ${params.fullName},`,
    '',
    `Thank you for connecting with Zentaro Impact regarding ${params.areaOfInterest}.`,
    'Zentaro Impact is currently in its pre-launch planning stage. Submitting an enquiry does not guarantee participation.',
    `Reference Code: ${params.referenceCode}`,
    `Submitted At (UTC): ${params.submittedAt}`,
    '',
    `${serverConfig.canonicalDomain}/impact`,
  ].join('\n')

  return dispatchSubmissionAndAck({
    submissionType: 'impact_interest',
    submissionId: params.interestId,
    companyEmail: {
      to: serverConfig.companyInboxEmail,
      replyTo: params.email,
      subject: companySubject,
      html: companyHtml,
      text: companyText,
    },
    ackEmail: {
      to: params.email,
      subject: ackSubject,
      html: ackHtml,
      text: ackText,
    },
  })
}
