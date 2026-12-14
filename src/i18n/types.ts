export interface TranslationBundle {
  ui: {
    brand: {
      subname: string
      ariaHome: string
      markAlt: string
      timezoneTitle: string
      timezoneText: string
    }
    nav: {
      primaryAria: string
      mobileAria: string
      openMenuAria: string
      closeMenuAria: string
      capabilities: string
      industries: string
      company: string
      insights: string
      academy?: string
      letsTalk: string
      languageAria: string
      searchPlaceholder: string
      searchAria: string
      searchClearAria: string
      searchQuickJump: string
      searchMatching: string
      searchEscHint: string
      searchEmpty: string
      searchGroups: {
        capability: string
        industry: string
        highlight: string
        philosophy: string
        company: string
        editorial: string
        expertise: string
        support: string
      }
      mega: {
        capabilities: {
          col1Heading: string
          col2Heading: string
          techLink: string
          allLink: string
          cardTag: string
          cardTitle: string
          cardLabel: string
          cardCta: string
        }
        industries: {
          col1Heading: string
          col2Heading: string
          allLink: string
          cardTag: string
          cardTitle: string
          cardLabel: string
          cardCta: string
        }
        company: {
          col1Heading: string
          col2Heading: string
          about: string
          philosophy: string
          whyZentaro: string
          leadership: string
          careers: string
          academy?: string
          approach: string
          expertise: string
          faq: string
          insights: string
          studio: string
          footerCta: string
          cardTag: string
          cardTitle: string
          cardLabel: string
          cardCta: string
        }
      }
      languagePanel: {
        kicker: string
        heading: string
        subheading: string
        currentBadge: string
        ariaLabel: string
      }
    }
    subnav: {
      ariaLabel: string
      items: {
        overview: string
        philosophy: string
        whyZentaro: string
        approach: string
        expertise: string
        leadership: string
        faq: string
      }
    }
    common: {
      skipToMain: string
      backToHome: string
      backToTop: string
      allCapabilities: string
      allInsights: string
      loading: string
      readArticle: string
      minRead: string
      optional: string
      viewArchitecture: string
      fullSpecification: string
      close: string
    }
    hero: {
      sectionAria: string
      pauseAria: string
      playAria: string
      slideSelectorAria: string
      slidePrefix: string
      prevAria: string
      nextAria: string
      sculptureCaption?: string
    }
    about: {
      cta: string
      whoWeServeLabel: string
      whoWeServeTitle: string
      whoWeServeSub: string
      highlightsTitle: string
      highlightsSub: string
    }
    industriesSection: {
      headingHighlight: string
      headingRest: string
      summary: string
      cta: string
      imageCaption: string
      imageAlt: string
      challengeLabel: string
      applicationsLabel: string
      outcomeLabel: string
    }
    capabilitiesSection: {
      heading: string
      subheading: string
      tablistAria: string
      outcomePrefix: string
      discussCta: string
      specCta: string
      autoPlayAria: string
      autoPauseAria: string
      prevAria: string
      nextAria: string
      archLink: string
    }
    principlesSection: {
      heading: string
      subheading: string
      visionTag: string
      visionTitle: string
      visionBody: string
      missionTag: string
      missionTitle: string
      missionBody: string
      standsForTag: string
      standsForTitle: string
      whyTag: string
      whyTitle: string
      whyIntro: string
      diffTag: string
      diffTitle: string
      diffPoints: string[]
      objectivesTag: string
      objectivesTitle: string
      quote: string
    }
    approachSection: {
      heading: string
      lead: string
      commitments: [string, string, string]
      cta: string
      photoAlt: string
      photoCaption: string
      techTitle: string
      techDisclaimer: string
      techCardAriaPrefix?: string
    }
    leadershipSection: {
      heading: string
      subheading: string
      focusLabel: string
      linkedinAria: string
    }
    insightsHome: {
      heading: string
      subheading: string
      exploreAllCta: string
      readCta: string
    }
    contactSection: {
      heading: string
      intro: string
      directEmail: string
      whatsapp: string
      whatsappMessage: string
      engagementLabel: string
      faqKicker: string
      faqSubtitle?: string
      faqExpandAll?: string
      faqCollapseAll?: string
      formTitle: string
      formSubtitle: string
      labels: {
        name: string
        email: string
        company: string
        website: string
        industry: string
        service: string
        budget: string
        timeline: string
        preferredContact: string
        contactNumber?: string
        description: string
      }
      placeholders: {
        name: string
        email: string
        company: string
        website: string
        contactNumber?: string
        description: string
      }
      helpers?: {
        email?: string
        contactNumber?: string
        description?: string
      }
      selects: {
        industryDefault: string
        otherIndustry: string
        serviceDefault: string
        notDecided: string
        budgetBelow350: string
        budget350to1650: string
        budget1650to5000: string
        budgetAbove5000: string
        preferDiscuss: string
        timelineImmediate: string
        timeline1Month: string
        timeline1to3Months: string
        timeline3to6Months: string
        timelineExploring: string
        contactEmailDefault: string
        contactEmail: string
        contactCall: string
        contactEither: string
      }
      submitIdle: string
      submitBusy: string
      privacyNotePre: string
      privacyLink: string
      privacyNotePost: string
      validation: {
        nameMin: string
        emailInvalid: string
        companyMin: string
        serviceRequired: string
        descriptionMin: string
        fixFields: string
        duplicateError: string
        submitErrorFallback: string
        submitSuccessFallback: string
      }
    }
    footer: {
      servicesHeading: string
      companyHeading: string
      resourcesHeading: string
      touchHeading: string
      about: string
      leadership: string
      philosophy: string
      careers: string
      contact: string
      insights: string
      academy?: string
      articles: string
      techPerspectives: string
      editorialCms: string
      startProject: string
      requestConsult: string
      directEmail: string
      rights: string
      colomboLocation: string
      privacy: string
      cookies?: string
      terms: string
      cookiePreferences: string
      timezoneChip: string
    }
    servicePage: {
      divisionBadge: string
      coreTitle: string
      outcomeLabel: string
      servicesBadge: string
      servicesHeadingPrefix: string
      appsBadge: string
      appsHeading: string
      disciplinesBadge?: string
      disciplinesHeading?: string
      disciplinesLead?: string
      connectedBadge?: string
      connectedHeading?: string
      connectedLead?: string
      exploreDivisionCta?: string
      archHeading: string
      archSubPrefix: string
      archSubSuffix: string
      discussPrefix: string
      relatedInsights: string
    }
    insightsPage: {
      badge: string
      heading: string
      subheading: string
      allTopics: string
      searchPlaceholder: string
      searchAria: string
      clearSearchAria: string
      tagsLabel: string
      clearFilter: string
      loading: string
      featuredBadge: string
      defaultCategory: string
      featuredTitleDefault: string
      readArticle: string
      readArrow: string
      morePerspectives: string
      noMatchTitle: string
      noMatchDesc: string
      resetFilters: string
      englishNotice: string
      authorFilterPrefix?: string
    }
    articlePage: {
      loading: string
      unavailableTitle: string
      backToInsights: string
      previewBannerPrefix: string
      previewBannerMiddle: string
      previewBannerSuffix: string
      returnToStudio: string
      allInsights: string
      copyLink: string
      copied: string
      share: string
      shareAria: string
      copyAria: string
      galleryTitle: string
      continueReading: string
      languageNotice: string
      wordsLabel?: string
      tocTitle?: string
      aboutAuthorTitle?: string
      moreFromPrefix?: string
      allByAuthor?: string
      expertiseLabel?: string
      backgroundLabel?: string
      linkedinLabel?: string
      websiteLabel?: string
    }
    privacyPage: {
      title: string
      meta: string
      noticeTitle: string
      noticeBody: string
      sections: Array<{ heading: string; paragraphs: string[]; bullets?: string[] }>
      cookiePreferencesCta: string
    }
    termsPage: {
      title: string
      meta: string
      noticeTitle: string
      noticeBody: string
      sections: Array<{ heading: string; paragraphs: string[]; bullets?: string[] }>
    }
    careersPage: {
      title: string
      meta: string
      intro1: string
      intro2: string
      practiceHeading: string
      partnersHeading: string
      partnersIntro: string
      cta: string
    }
    academyPage?: {
      comingSoonBadge: string
      heroTitle: string
      heroDescription: string
      ctaUpdates: string
      ctaCourses: string
      preLaunchNote: string
      catalogTitle: string
      catalogSubtitle: string
      deliveryTitle: string
      deliverySubtitle: string
      selfPacedTitle: string
      instructorPacedTitle: string
      verificationTitle: string
      verificationBody: string
      formTitle: string
      formBody: string
      submitCta: string
    }
    notFound: {
      badge: string
      heading: string
      leadPrefix: string
      leadSuffix: string
      returnHome: string
      goBack: string
      contactCta: string
      exploreTitle: string
      exploreDesc: string
      insightsTitle: string
      insightsDesc: string
      industriesTitle: string
      industriesDesc: string
    }
    cookie: {
      regionAria: string
      title: string
      renewalTitle?: string
      bannerDesc: string
      renewalDesc?: string
      privacyPolicy: string
      cookiePolicy?: string
      customise: string
      rejectNonEssential: string
      acceptAll: string
      modalTitle: string
      closeAria: string
      modalDesc: string
      strictTitle: string
      strictDesc: string
      alwaysActive: string
      functionalTitle?: string
      functionalDesc?: string
      analyticsTitle: string
      analyticsDesc: string
      advertisingTitle?: string
      advertisingDesc?: string
      advertisingNoneNote?: string
      savePreferences: string
      savedNotice: string
      statusEnabled?: string
      statusDisabled?: string
      policyVersionLabel?: string
    }
    seo: {
      homeTitle: string
      homeDescription: string
      servicesTitle: string
      servicesDescription: string
      insightsTitle: string
      insightsDescription: string
      privacyTitle: string
      privacyDescription: string
      cookiesTitle?: string
      cookiesDescription?: string
      termsTitle: string
      termsDescription: string
      careersTitle: string
      careersDescription: string
      notFoundTitle: string
      notFoundDescription: string
    }
  }
  data: {
    site: {
      primaryTagline: string
      supportingTagline: string
      valueProposition: string
      extendedIntro: string
    }
    heroSlides: Array<{
      headlineTop: string
      headlineBottom: string
      summary: string
      primaryLabel: string
      secondaryLabel: string
      sceneTag: string
    }>
    services: Array<{
      id: string
      title: string
      shortTitle: string
      line: string
      detail: string
      capabilities: string[]
      offerings: string[]
      applications: string[]
      value: string
      imageAlt: string
      imageCaption: string
      disciplinesLead?: string
      disciplineGroups?: Array<{ title: string; summary: string; items: string[] }>
      relatedServices?: Array<{ id: string; role: string; summary: string }>
    }>
    industries: Array<{
      id: string
      title: string
      summary: string
      detail: string
      challenges: string
      relevantCapabilities: string[]
      applications: string[]
      outcome: string
    }>
    principles: Array<{
      number: string
      howItShapes: string
      title: string
      description: string
    }>
    whyChooseZentaro: Array<{ title: string; desc: string }>
    companyObjectives: string[]
    whoWeServe: string[]
    whoWeServeCards: Array<{ id: string; title: string; desc: string }>
    engagementTypes: string[]
    conceptHighlights: Array<{
      id: string
      tag: string
      title: string
      summary: string
      ctaLabel: string
      imageAlt: string
    }>
    approachSteps: Array<{ n: string; title: string; desc: string }>
    technologyGroups: Array<{
      category: string
      summary?: string
      tools: string[]
      subgroups?: Array<{ title: string; items: string[] }>
      linkHref?: string
      linkLabel?: string
    }>
    leadership: Array<{
      role: string
      focus: string
      intro: string
    }>
    fallbackInsights: Array<{
      id: string
      category: string
      title: string
      desc: string
      status: string
    }>
    faqs: Array<{ question: string; answer: string }>
    careersPotentialAreas: string[]
    partnershipCategories: string[]
  }
}
