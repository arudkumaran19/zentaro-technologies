import { useMemo } from 'react'
import { leadership, siteConfig } from '../config/site'
import {
  conceptHighlights,
  industries,
  principles,
  services,
  technologyGroups as baseTechnologyGroups,
} from '../data/zentaroData'
import { useI18n } from './I18nContext'

export function useLocalizedData() {
  const { bundle, localizePath } = useI18n()
  const { ui, data } = bundle

  return useMemo(() => {
    const localizedHeroSlides = [
      {
        id: 'intelligence',
        ...data.heroSlides[0],
        primaryHref: '#capabilities',
        secondaryHref: '#contact',
      },
      {
        id: 'applied-ai',
        ...data.heroSlides[1],
        primaryHref: '#capabilities',
        secondaryHref: localizePath('/insights/where-ai-removes-friction-and-where-people-stay-in-control'),
      },
      {
        id: 'security-first',
        ...data.heroSlides[2],
        primaryHref: '#approach',
        secondaryHref: '#leadership',
      },
    ]

    const localizedServices = services.map((base, idx) => {
      const tr = data.services.find((s) => s.id === base.id) ?? data.services[idx]
      return {
        ...base,
        title: tr?.title ?? base.title,
        shortTitle: tr?.shortTitle ?? base.shortTitle,
        line: tr?.line ?? base.line,
        detail: tr?.detail ?? base.detail,
        capabilities: tr?.capabilities ?? base.capabilities,
        offerings: tr?.offerings ?? base.offerings,
        applications: tr?.applications ?? base.applications,
        value: tr?.value ?? base.value,
        imageAlt: tr?.imageAlt ?? base.imageAlt,
        imageCaption: tr?.imageCaption ?? base.imageCaption,
        disciplinesLead: tr?.disciplinesLead ?? base.disciplinesLead,
        disciplineGroups: tr?.disciplineGroups ?? base.disciplineGroups,
        relatedServices: tr?.relatedServices ?? base.relatedServices,
      }
    })

    const localizedIndustries = industries.map((base, idx) => {
      const tr = data.industries.find((ind) => ind.id === base.id) ?? data.industries[idx]
      return {
        ...base,
        title: tr?.title ?? base.title,
        summary: tr?.summary ?? base.summary,
        detail: tr?.detail ?? base.detail,
        challenges: tr?.challenges ?? base.challenges,
        applications: tr?.applications ?? base.applications,
        outcome: tr?.outcome ?? base.outcome,
        relevantCapabilities: base.relevantCapabilities.map((cap, capIdx) => ({
          id: cap.id,
          label: tr?.relevantCapabilities?.[capIdx] ?? localizedServices.find((s) => s.id === cap.id)?.title ?? cap.label,
        })),
      }
    })

    const localizedPrinciples = principles.map((base, idx) => {
      const tr = data.principles[idx]
      return {
        ...base,
        number: tr?.number ?? base.number,
        howItShapes: tr?.howItShapes ?? base.howItShapes,
        title: tr?.title ?? base.title,
        description: tr?.description ?? base.description,
      }
    })

    const localizedHighlights = conceptHighlights.map((base, idx) => {
      const tr = data.conceptHighlights.find((h) => h.id === base.id) ?? data.conceptHighlights[idx]
      return {
        ...base,
        tag: tr?.tag ?? base.tag,
        title: tr?.title ?? base.title,
        summary: tr?.summary ?? base.summary,
        ctaLabel: tr?.ctaLabel ?? base.ctaLabel,
        imageAlt: tr?.imageAlt ?? base.imageAlt,
        href: localizePath(base.href),
      }
    })

    const localizedLeadership = leadership.map((person, idx) => {
      const tr = data.leadership[idx]
      return {
        ...person,
        role: tr?.role ?? person.role,
        focus: tr?.focus ?? person.focus,
        intro: tr?.intro ?? person.intro,
      }
    })

    const localizedTechGroups = data.technologyGroups.map((group, idx) => {
      const baseGroup = baseTechnologyGroups[idx]
      return {
        category: group.category,
        summary: group.summary ?? baseGroup?.summary,
        tools: group.tools,
        subgroups: group.subgroups ?? baseGroup?.subgroups,
        linkHref: group.linkHref ?? baseGroup?.linkHref,
        linkLabel: group.linkLabel ?? baseGroup?.linkLabel,
      }
    })

    const localizedStickyAnchors = [
      { label: ui.subnav.items.overview, href: '#about' },
      { label: ui.subnav.items.philosophy, href: '#principles' },
      { label: ui.subnav.items.whyZentaro, href: '#why-zentaro' },
      { label: ui.subnav.items.approach, href: '#approach' },
      { label: ui.subnav.items.expertise, href: '#technology' },
      { label: ui.subnav.items.leadership, href: '#leadership' },
      { label: ui.subnav.items.faq, href: '#faq' },
    ]

    const aiService = localizedServices[0]
    const aiDisciplineEntries = (aiService?.disciplineGroups ?? []).map((grp) => ({
      title: grp.title,
      group: ui.nav.searchGroups.expertise,
      detail: `${grp.summary} (${grp.items.slice(0, 3).join(', ')})`,
      href: '/services/ai-systems',
      serviceIndex: undefined,
      industryIndex: undefined,
    }))

    const localizedSearchCatalog = [
      ...localizedServices.map((s, idx) => ({
        title: s.title,
        group: ui.nav.searchGroups.capability,
        detail: s.line,
        href: '#capabilities',
        serviceIndex: idx,
        industryIndex: undefined,
      })),
      ...aiDisciplineEntries,
      {
        title: 'Business-Specific AI & RAG Assistants',
        group: ui.nav.searchGroups.expertise,
        detail: 'Internal employee knowledge assistants, document-aware RAG, customer support assistants, and API integrations',
        href: '/services/ai-systems#discipline-generative-ai-llm-engineering',
        serviceIndex: undefined,
        industryIndex: undefined,
      },
      ...localizedIndustries.map((ind, idx) => ({
        title: ind.title,
        group: ui.nav.searchGroups.industry,
        detail: ind.summary,
        href: '#industries',
        serviceIndex: undefined,
        industryIndex: idx,
      })),
      ...localizedHighlights.map((h) => ({
        title: h.title,
        group: ui.nav.searchGroups.highlight,
        detail: h.summary,
        href: h.href,
        serviceIndex: undefined,
        industryIndex: undefined,
      })),
      ...localizedPrinciples.map((pr) => ({
        title: `${pr.name} | ${pr.title}`,
        group: ui.nav.searchGroups.philosophy,
        detail: pr.description,
        href: '#principles',
        serviceIndex: undefined,
        industryIndex: undefined,
      })),
      {
        title: ui.nav.mega.company.leadership,
        group: ui.nav.searchGroups.company,
        detail: ui.leadershipSection.subheading,
        href: '#leadership',
        serviceIndex: undefined,
        industryIndex: undefined,
      },
      {
        title: ui.insightsHome.heading,
        group: ui.nav.searchGroups.editorial,
        detail: ui.insightsHome.subheading,
        href: localizePath('/insights'),
        serviceIndex: undefined,
        industryIndex: undefined,
      },
      {
        title: ui.approachSection.techTitle,
        group: ui.nav.searchGroups.expertise,
        detail: localizedTechGroups.flatMap((g) => g.tools).slice(0, 6).join(', '),
        href: '#technology',
        serviceIndex: undefined,
        industryIndex: undefined,
      },
      {
        title: ui.nav.mega.company.whyZentaro,
        group: ui.nav.searchGroups.company,
        detail: ui.principlesSection.whyTitle,
        href: '#why-zentaro',
        serviceIndex: undefined,
        industryIndex: undefined,
      },
      {
        title: ui.subnav.items.faq,
        group: ui.nav.searchGroups.support,
        detail: data.faqs[0]?.question ?? '',
        href: '#faq',
        serviceIndex: undefined,
        industryIndex: undefined,
      },
    ]

    return {
      ui,
      site: {
        ...siteConfig,
        primaryTagline: data.site.primaryTagline,
        supportingTagline: data.site.supportingTagline,
        valueProposition: data.site.valueProposition,
        extendedIntro: data.site.extendedIntro,
      },
      heroSlides: localizedHeroSlides,
      services: localizedServices,
      industries: localizedIndustries,
      principles: localizedPrinciples,
      whyChooseZentaro: data.whyChooseZentaro,
      companyObjectives: data.companyObjectives,
      whoWeServe: data.whoWeServe,
      whoWeServeCards: data.whoWeServeCards,
      engagementTypes: data.engagementTypes,
      conceptHighlights: localizedHighlights,
      approachSteps: data.approachSteps,
      technologyGroups: localizedTechGroups,
      leadership: localizedLeadership,
      fallbackInsights: data.fallbackInsights,
      faqs: data.faqs,
      careersPotentialAreas: data.careersPotentialAreas,
      partnershipCategories: data.partnershipCategories,
      stickyAnchors: localizedStickyAnchors,
      searchCatalog: localizedSearchCatalog,
    }
  }, [bundle, data, localizePath, ui])
}
