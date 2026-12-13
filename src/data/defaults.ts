import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AdminConfig,
  GalleryItem,
  ServiceItem,
  StudioSettings,
} from '../types/crm';
import { db } from '../lib/firebase';

export const STUDIO_IMAGES = {
  hero: '/src/assets/images/hero_luxury_porsche_1797148013269.jpg',
  ceramic: '/src/assets/images/ceramic_coating_gloss_1797148013743.jpg',
  ppf: '/src/assets/images/ppf_studio_bay_1797148014128.jpg',
  correction: '/src/assets/images/paint_correction_mirror_1797148015262.jpg',
  interior: '/src/assets/images/interior_leather_detail_1797148015900.jpg',
  facility: '/src/assets/images/studio_facility_bay_1797148014853.jpg',
  logoProfile: '/assets/aistudio/IMG_2651_0835e49f.png',
};

export const DEFAULT_STUDIO_SETTINGS: StudioSettings = {
  businessName: 'CARSPAA STUDIO',
  tagline: 'Purity In Every Polish',
  phone: '+91 94794 11313',
  whatsappNumber: '+91 94794 11313',
  email: 'carspaaofficial@gmail.com',
  address: 'SCO 25, Near Nabha Sahib Gurudwara, District SAS Nagar Mohali, Punjab 140603',
  cityRegion: 'Mohali, Punjab, India',
  lat: 30.6542,
  lng: 76.7875,
  openingHours: 'Mon–Sun 09:00 AM – 08:00 PM',
  taxRate: 18,
  currencySymbol: '₹',
  instagramHandle: '@carspaaofficial',
  instagramUrl: 'https://www.instagram.com/carspaaofficial/',
  facebookPageName: 'Carspaa The Premium Detailing Studio',
  facebookUrl: 'https://www.facebook.com/carspaaofficial/',
  youtubeHandle: '@carspaaofficial',
  youtubeUrl: 'https://www.youtube.com/@carspaaofficial',
  heroHeadline: 'PERFECTION IN EVERY DETAIL.',
  heroSubheading:
    'Premium Car Detailing. Advanced Protection. Unmatched Finish.',
  aboutStory:
    'CarsPaa Studio was established with a singular craft philosophy: Purity In Every Polish. Every vehicle entering our climate-controlled detailing bays receives calibrated inspection lighting, pH-neutral decontamination, and surface-specific protection engineered for lasting clarity.',
  philosophy:
    'We never rush clear coat or mask imperfections with temporary fillers. Every stage—from precision decontamination and multi-stage machine polishing to self-healing PPF and ceramic bonding—is documented and verified under multi-spectrum studio lighting.',
};

export const DEFAULT_ADMIN_CONFIG: AdminConfig = {
  workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  openTime: '09:00',
  closeTime: '19:00',
  slotDurationMinutes: 60,
  maxBaysPerSlot: 2,
  autoReminders: true,
  whatsappBusinessEnabled: false,
  smtpHost: '',
  smtpPort: '587',
  smtpSenderEmail: '',
  lowStockAlertDefault: 5,
  demoSeeded: false,
};

export const DEFAULT_SERVICES: ServiceItem[] = [
  {
    id: 'ceramic-coating',
    name: 'Ceramic Coating',
    slug: 'ceramic-coating',
    category: 'Surface Protection',
    tagline: 'Hydrophobic liquid-glass armor with multi-year chemical resistance.',
    description:
      'High-solids SiO2 and graphene-infused ceramic coatings chemically bond to your factory clear coat, locking in deep optical gloss while repelling water, UV oxidation, bird droppings, and road grime.',
    duration: '1–2 Days (with curing)',
    imageKey: STUDIO_IMAGES.ceramic,
    benefits: [
      'Extreme hydrophobic water beading & self-cleaning behavior',
      'UV & oxidation defense preventing clear-coat fade',
      'Deep liquid-glass reflection and slickness',
      'Resistance against light chemical etching and road salts',
    ],
    features: [
      'Multi-stage iron & clay decontamination wash',
      'Single or multi-stage gloss enhancement polish',
      'Infrared lamp curing in dust-controlled bay',
      'Wheel faces, glass & trim coating options',
    ],
    packages: [
      {
        id: 'cc-essential',
        name: 'Essential Ceramic Shield',
        description: 'Single-layer SiO2 protection for daily-driven vehicles.',
        price: 0,
        duration: '1 Day',
        warranty: 'Configurable in CRM',
        highlights: ['Decon Wash', '1-Stage Polish', '9H Ceramic Layer'],
      },
      {
        id: 'cc-signature',
        name: 'Signature Multi-Layer Ceramic',
        description: 'Dual-layer base + top hydrophobic coat for deep mirror gloss.',
        price: 0,
        duration: '2 Days',
        warranty: 'Configurable in CRM',
        highlights: ['2-Stage Correction', 'Dual Ceramic Matrix', 'Glass & Trim Coat'],
      },
    ],
    faqs: [
      {
        question: 'How should I maintain my ceramic-coated vehicle?',
        answer:
          'Use pH-neutral automotive shampoo and clean microfiber wash mitts, avoiding abrasive automatic brush washes.',
      },
      {
        question: 'Is paint correction performed before coating?',
        answer:
          'Yes. Because ceramic coating locks in the underlying finish, we polish out swirls and micro-marring prior to application.',
      },
    ],
    active: true,
    sortOrder: 1,
  },
  {
    id: 'paint-protection-film',
    name: 'Paint Protection Film (PPF)',
    slug: 'paint-protection-film',
    category: 'Impact Armor',
    tagline: 'Optically clear self-healing urethane defense against stone chips.',
    description:
      'Precision computer-plotted and custom-wrapped aliphatic polyurethane film shields high-impact panels—or the entire body—from rock chips, road debris, scratches, and harsh weather with heat-activated self-healing.',
    duration: '2–4 Days',
    imageKey: STUDIO_IMAGES.ppf,
    benefits: [
      'Heat-activated self-healing top coat erases light swirls',
      'Guards against highway rock chips, gravel & scuffing',
      'Available in optical high-gloss or bespoke satin stealth finish',
      'Preserves original factory paintwork and resale value',
    ],
    features: [
      'Custom precision plotter templates with wrapped edges',
      'Dust-isolated dedicated PPF installation bay',
      'Zero orange-peel optical clarity film',
      'Post-installation inspection after curing window',
    ],
    packages: [
      {
        id: 'ppf-front',
        name: 'High-Impact Front Track Pack',
        description: 'Covers front bumper, full hood, front fenders, mirrors & headlights.',
        price: 0,
        duration: '1–2 Days',
        warranty: 'Configurable in CRM',
        highlights: ['Front Bumper & Hood', 'Fenders & Mirrors', 'Wrapped Edges'],
      },
      {
        id: 'ppf-full',
        name: 'Full Body Armor (Gloss or Stealth)',
        description: 'Complete panel-by-panel wrap for total exterior preservation.',
        price: 0,
        duration: '3–4 Days',
        warranty: 'Configurable in CRM',
        highlights: ['Every Painted Panel', 'Gloss or Matte Stealth', 'Ceramic Top Coat Option'],
      },
    ],
    faqs: [
      {
        question: 'Can PPF be removed safely years later?',
        answer:
          'Yes. Quality polyurethane films remove cleanly without harming cured OEM paint.',
      },
      {
        question: 'Can ceramic coating be applied over PPF?',
        answer:
          'Yes, applying a PPF-specific ceramic top coat boosts stain resistance and makes washing effortless.',
      },
    ],
    active: true,
    sortOrder: 2,
  },
  {
    id: 'full-service-wash',
    name: 'Full Service Wash',
    slug: 'full-service-wash',
    category: 'Maintenance Care',
    tagline: 'Thorough exterior snow-foam wash and meticulous cabin refresh.',
    description:
      'Far beyond a standard car wash—our two-bucket pH-neutral snow-foam wash, wheel barrel cleaning, air-blow drying, and thorough interior vacuuming keep coated and uncoated vehicles spotless.',
    duration: '90–120 Minutes',
    imageKey: STUDIO_IMAGES.facility,
    benefits: [
      'Scratch-free two-bucket & grit-guard wash method',
      'Deep brake-dust removal from alloy faces and barrels',
      'Crisp interior vacuum, dash wipe-down & streak-free glass',
      'Safe for matte wraps, PPF, and ceramic coatings',
    ],
    features: [
      'Pre-wash citrus & snow foam dwell',
      'Soft boar-hair detailing brush emblem & trim cleaning',
      'Filtered deionized spot-free rinse & air-blade drying',
      'Tire dressing with satin non-sling finish',
    ],
    packages: [
      {
        id: 'fsw-studio',
        name: 'Studio Maintenance Wash',
        description: 'Complete safe exterior wash plus interior vacuum and glass.',
        price: 0,
        duration: '90 Mins',
        highlights: ['Snow Foam Bath', 'Wheel & Arch Clean', 'Cabin Vacuum & Wipe'],
      },
    ],
    faqs: [
      {
        question: 'How often should I schedule a studio maintenance wash?',
        answer:
          'Every 2 to 3 weeks helps prevent bonded contaminants from dulling your clear coat or ceramic coating.',
      },
    ],
    active: true,
    sortOrder: 3,
  },
  {
    id: 'express-exterior',
    name: 'Express Exterior',
    slug: 'express-exterior',
    category: 'Maintenance Care',
    tagline: 'Rapid pH-balanced hand wash, wheel detail, and spray sealant.',
    description:
      'Designed for busy schedules when your vehicle needs a safe, spotless exterior refresh without compromising paint safety.',
    duration: '45–60 Minutes',
    imageKey: STUDIO_IMAGES.hero,
    benefits: [
      'Swirl-safe hand wash in under an hour',
      'Instant SiO2 spray sealant gloss boost',
      'Clean wheel faces, arches & satin tire finish',
    ],
    features: [
      'Active foam pre-soak to lift road grit',
      'Microfiber plush towel + warm air drying',
      'Exterior glass polish & trim dressing',
    ],
    packages: [
      {
        id: 'exp-ext',
        name: 'Express Exterior Refresh',
        description: 'Fast, touch-safe studio exterior wash & hydrophobic topper.',
        price: 0,
        duration: '45–60 Mins',
        highlights: ['pH-Neutral Wash', 'Wheel Detail', 'Gloss Topper'],
      },
    ],
    faqs: [
      {
        question: 'Is Express Exterior safe for ceramic-coated cars?',
        answer:
          'Yes. We use coating-safe pH-neutral soaps and boost hydrophobic performance with an SiO2 topper.',
      },
    ],
    active: true,
    sortOrder: 4,
  },
  {
    id: 'car-detailing',
    name: 'Car Detailing',
    slug: 'car-detailing',
    category: 'Complete Restoration',
    tagline: 'Comprehensive inside-and-out rejuvenation for showroom presence.',
    description:
      'Our signature bumper-to-bumper detailing package pairs deep exterior decontamination and gloss polishing with complete cabin sanitization, engine bay dressing, and durable wax or sealant protection.',
    duration: '4–6 Hours',
    imageKey: STUDIO_IMAGES.correction,
    benefits: [
      'Restores showroom depth to paint, chrome, and trim',
      'Sanitizes cabin surfaces, vents, carpets, and upholstery',
      'Removes embedded tar, iron fallout, and tree sap',
      'Protects exterior paintwork with carnauba or synthetic sealant',
    ],
    features: [
      'Full chemical & clay-bar decontamination',
      'One-step machine gloss polish',
      'Engine bay safe clean & OEM satin dressing',
      'Complete interior deep vacuum, steam & leather care',
    ],
    packages: [
      {
        id: 'cd-complete',
        name: 'Signature Full Car Detailing',
        description: 'Complete exterior, interior, engine bay & wheel restoration.',
        price: 0,
        duration: '5 Hours',
        highlights: ['Clay & Gloss Polish', 'Interior Steam & Leather', 'Engine Bay Detail'],
      },
    ],
    faqs: [
      {
        question: 'Does full car detailing remove deep scratches?',
        answer:
          'Light oxidation and hazing are improved with our gloss polish; deeper swirls require our multi-stage Paint Correction service.',
      },
    ],
    active: true,
    sortOrder: 5,
  },
  {
    id: 'window-films',
    name: 'Window Films',
    slug: 'window-films',
    category: 'Thermal & UV Shield',
    tagline: 'Nano-ceramic heat rejection, glare reduction, and crisp privacy.',
    description:
      'Precision-cut nano-ceramic automotive window films reject intense infrared solar heat and 99% of harmful UV rays while preserving crystal-clear night visibility and zero signal interference.',
    duration: '2–3 Hours',
    imageKey: STUDIO_IMAGES.ppf,
    benefits: [
      'Rejects high solar infrared heat for cooler cabin comfort',
      'Blocks 99% UV rays protecting passengers & leather dash',
      'Non-metallic nano-ceramic formula ensures zero GPS/5G interference',
      'Clean edge-to-edge fitment with zero bubbling',
    ],
    features: [
      'Computer-cut patterns tailored to exact glass curvature',
      'Dust-free indoor glass prep & micro-edge shaving',
      'Multiple VLT shade levels compliant with local regulations',
    ],
    packages: [
      {
        id: 'wf-ceramic',
        name: 'Nano-Ceramic Thermal Film',
        description: 'Side & rear glass or full-cabin heat rejection package.',
        price: 0,
        duration: '2–3 Hours',
        highlights: ['99% UV Rejection', 'IR Heat Shield', 'Signal-Safe Ceramic'],
      },
    ],
    faqs: [
      {
        question: 'How long before I can roll down my windows?',
        answer:
          'We recommend waiting 48–72 hours after installation for the mounting solution to cure completely.',
      },
    ],
    active: true,
    sortOrder: 6,
  },
  {
    id: 'paint-correction',
    name: 'Paint Correction',
    slug: 'paint-correction',
    category: 'Surface Restoration',
    tagline: 'Precision multi-stage machine polishing for mirror-true clarity.',
    description:
      'Using ultrasonic paint thickness gauges and dual-action + rotary polishing systems, we safely level clear-coat defects—removing swirl marks, wash marring, holograms, water spot etching, and light scratches.',
    duration: '1–2 Days',
    imageKey: STUDIO_IMAGES.correction,
    benefits: [
      'Eliminates 75%–95%+ of swirl marks, cobwebbing & holograms',
      'Ultrasonic clear-coat depth measurements on every panel',
      'Brings back crisp optical reflection and color richness',
      'Ideal foundation before Ceramic Coating or PPF',
    ],
    features: [
      'Panel-by-panel paint depth mapping',
      'Multi-spectrum Scangrip swirl inspection',
      '2-stage or 3-stage cutting, refining & jeweling polish',
      'IPA panel wipe ensuring true defect removal without fillers',
    ],
    packages: [
      {
        id: 'pc-stage1',
        name: 'Stage 1 Gloss Enhancement',
        description: 'Single-stage polish removing light swirls and boosting clarity.',
        price: 0,
        duration: '6–8 Hours',
        highlights: ['Depth Inspection', '1-Stage Machine Polish', 'Sealant Finish'],
      },
      {
        id: 'pc-stage2',
        name: 'Multi-Stage Concours Correction',
        description: '2–3 stage heavy cut and jewel refinement for dark & exotic finishes.',
        price: 0,
        duration: '1–2 Days',
        highlights: ['Heavy Defect Leveling', 'Hologram Removal', 'Mirror Refinement'],
      },
    ],
    faqs: [
      {
        question: 'Will paint correction thin my clear coat dangerously?',
        answer:
          'No. We measure clear-coat thickness on every panel first and remove only microscopic microns needed for optical clarity.',
      },
    ],
    active: true,
    sortOrder: 7,
  },
  {
    id: 'interior-deep-cleaning',
    name: 'Interior Deep Cleaning',
    slug: 'interior-deep-cleaning',
    category: 'Cabin Restoration',
    tagline: 'Dry-steam sanitization, Nappa leather conditioning & odor elimination.',
    description:
      'Restore your cabin to a fresh, factory-matte standard. We deep-clean carpets, headliners, Alcantara, vents, and perforated leather using dry steam, gentle enzymes, and pH-balanced matte conditioners.',
    duration: '3–5 Hours',
    imageKey: STUDIO_IMAGES.interior,
    benefits: [
      'Removes stubborn stains, body oils, and embedded dust',
      'Dry-steam sanitization across AC vents, switches & crevices',
      'Supple, non-greasy OEM matte finish on Nappa & stitched leather',
      'Alcantara-safe gentle agitation and fiber restoration',
    ],
    features: [
      'Hot-water fabric extraction for seats, mats & trunk',
      'pH-neutral leather deep-pore cleanse & UV conditioner',
      'Air duct & cabin odor neutralization treatment',
      'Pedal, rail & trim precision brush detailing',
    ],
    packages: [
      {
        id: 'int-deep',
        name: 'Cabin Deep Restoration',
        description: 'Full interior steam, extraction, leather & Alcantara conditioning.',
        price: 0,
        duration: '4 Hours',
        highlights: ['Steam Sanitization', 'Fabric Extraction', 'Matte Leather Care'],
      },
    ],
    faqs: [
      {
        question: 'Will my leather seats look shiny or slippery afterward?',
        answer:
          'Never. Healthy clean automotive leather has a rich factory matte finish—never greasy gloss.',
      },
    ],
    active: true,
    sortOrder: 8,
  },
];

export const DEFAULT_GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'gal-ceramic-gt3',
    title: 'Obsidian GT3 Ceramic Mirror Finish',
    category: 'Ceramic Coating',
    vehicleName: 'Porsche 911 GT3',
    description:
      'Multi-stage paint correction followed by dual-layer ceramic protection under studio LED inspection.',
    imageUrl: STUDIO_IMAGES.hero,
    beforeImageUrl: STUDIO_IMAGES.correction,
    isBeforeAfter: true,
    featured: true,
  },
  {
    id: 'gal-hydrophobic-hood',
    title: 'Hydrophobic Surface Tension Test',
    category: 'Ceramic Coating',
    vehicleName: 'Luxury Performance Coupe',
    description:
      'Uniform high-contact-angle water beading post-infrared ceramic curing.',
    imageUrl: STUDIO_IMAGES.ceramic,
    isBeforeAfter: false,
    featured: true,
  },
  {
    id: 'gal-ppf-stealth',
    title: 'Full Satin Stealth PPF Installation',
    category: 'PPF Installations',
    vehicleName: 'Aston Martin DBS',
    description:
      'Seamless wrapped edges and custom-plotted self-healing stealth armor.',
    imageUrl: STUDIO_IMAGES.ppf,
    isBeforeAfter: false,
    featured: true,
  },
  {
    id: 'gal-paint-correction',
    title: 'Multi-Spectrum Inspection & Swirl Removal',
    category: 'Paint Correction',
    vehicleName: 'Obsidian Sport Coupe',
    description:
      'Eliminating wash marring and holograms to achieve distortion-free clarity.',
    imageUrl: STUDIO_IMAGES.correction,
    beforeImageUrl: STUDIO_IMAGES.ceramic,
    isBeforeAfter: true,
    featured: true,
  },
  {
    id: 'gal-interior-gt3rs',
    title: 'Alcantara & Nappa Cockpit Restoration',
    category: 'Interior Detailing',
    vehicleName: 'Porsche GT3 RS Cabin',
    description:
      'Dry-steam sanitization, stitching preservation, and factory-matte leather nourishment.',
    imageUrl: STUDIO_IMAGES.interior,
    isBeforeAfter: false,
    featured: true,
  },
  {
    id: 'gal-studio-bays',
    title: 'Climate-Controlled Studio Bays',
    category: 'Customer Vehicles',
    vehicleName: 'Client Fleet Showcase',
    description:
      'Dedicated ceramic, PPF, and inspection bays designed for dust-controlled precision.',
    imageUrl: STUDIO_IMAGES.facility,
    isBeforeAfter: false,
    featured: true,
  },
];

export async function initializeStudioCatalogInFirestore(): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'settings', 'studio'), {
    ...DEFAULT_STUDIO_SETTINGS,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'adminSettings', 'config'), {
    ...DEFAULT_ADMIN_CONFIG,
    updatedAt: serverTimestamp(),
  });
  for (const svc of DEFAULT_SERVICES) {
    const { id: svcId, ...svcPayload } = svc;
    batch.set(doc(db, 'services', svcId), {
      ...svcPayload,
      updatedAt: serverTimestamp(),
    });
  }
  for (const gal of DEFAULT_GALLERY_ITEMS) {
    const { id: galId, ...galPayload } = gal;
    batch.set(doc(db, 'gallery', galId), {
      ...galPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

export async function seedDemoCrmData(actorName: string): Promise<void> {
  const batch = writeBatch(db);
  const today = new Date();
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  const tomorrow = new Date(today.getTime() + 86400000);
  const nextWeek = new Date(today.getTime() + 4 * 86400000);

  const demoCustomers = [
    {
      id: 'demo-cust-1',
      customerCode: 'CS-DEMO-101',
      fullName: 'Aarav Mehta (Demo)',
      phone: '+00 000 101 0001',
      email: 'demo.aarav@example.com',
      address: 'Demo Sector 17 Plaza Area',
      lat: 30.7415,
      lng: 76.7832,
      vehicleBrand: 'Porsche',
      vehicleModel: '911 Carrera',
      vehicleReg: 'DEMO-911',
      notes: 'Demo record: Prefers morning drop-off and satin tire finish.',
      birthday: '1991-12-18',
      totalBookings: 2,
      totalSpending: 1450,
      lastServiceDate: fmt(today),
      lifetimeValue: 1450,
      isDemo: true,
    },
    {
      id: 'demo-cust-2',
      customerCode: 'CS-DEMO-102',
      fullName: 'Kabir Gill (Demo)',
      phone: '+00 000 102 0002',
      email: 'demo.kabir@example.com',
      address: 'Demo Golf Links Avenue',
      lat: 30.7262,
      lng: 76.8012,
      vehicleBrand: 'BMW',
      vehicleModel: 'M4 Competition',
      vehicleReg: 'DEMO-M400',
      notes: 'Demo record: Interested in full body matte PPF.',
      birthday: '1988-05-14',
      totalBookings: 1,
      totalSpending: 850,
      lastServiceDate: fmt(today),
      lifetimeValue: 850,
      isDemo: true,
    },
    {
      id: 'demo-cust-3',
      customerCode: 'CS-DEMO-103',
      fullName: 'Simran Kaur (Demo)',
      phone: '+00 000 103 0003',
      email: 'demo.simran@example.com',
      address: 'Demo Lakeside Boulevard',
      lat: 30.7488,
      lng: 76.8141,
      vehicleBrand: 'Mercedes-AMG',
      vehicleModel: 'G63',
      vehicleReg: 'DEMO-G63',
      notes: 'Demo record: Bi-monthly studio maintenance plan.',
      birthday: '1994-12-20',
      totalBookings: 3,
      totalSpending: 2100,
      lastServiceDate: fmt(today),
      lifetimeValue: 2100,
      isDemo: true,
    },
  ];

  for (const c of demoCustomers) {
    const { id: custId, ...custPayload } = c;
    batch.set(doc(db, 'customers', custId), {
      ...custPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const demoLeads = [
    {
      id: 'demo-lead-1',
      name: 'Rohan Sharma (Demo)',
      phone: '+00 000 201 0001',
      email: 'demo.rohan@example.com',
      vehicleInfo: 'Audi RS7 (2025)',
      serviceInterest: 'Ceramic Coating',
      source: 'Instagram',
      stage: 'Interested',
      followUpDate: fmt(tomorrow),
      notes: 'Demo lead: Requested ceramic coating package comparison.',
      communicationLog: [
        {
          date: fmt(today),
          channel: 'Instagram',
          summary: 'Sent initial ceramic coating brochure (Demo)',
          author: actorName,
        },
      ],
      isDemo: true,
    },
    {
      id: 'demo-lead-2',
      name: 'Vikram Singh (Demo)',
      phone: '+00 000 202 0002',
      email: 'demo.vikram@example.com',
      vehicleInfo: 'Range Rover Autobiography',
      serviceInterest: 'Paint Protection Film (PPF)',
      source: 'WhatsApp',
      stage: 'Quotation Sent',
      followUpDate: fmt(tomorrow),
      notes: 'Demo lead: Awaiting full-body gloss PPF quote approval.',
      communicationLog: [],
      isDemo: true,
    },
    {
      id: 'demo-lead-3',
      name: 'Ananya Verma (Demo)',
      phone: '+00 000 203 0003',
      email: 'demo.ananya@example.com',
      vehicleInfo: 'Volvo XC90',
      serviceInterest: 'Interior Deep Cleaning',
      source: 'Website',
      stage: 'New Lead',
      followUpDate: fmt(today),
      notes: 'Demo lead: Submitted web enquiry for cabin steam detail.',
      communicationLog: [],
      isDemo: true,
    },
  ];

  for (const l of demoLeads) {
    const { id: leadId, ...leadPayload } = l;
    batch.set(doc(db, 'leads', leadId), {
      ...leadPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const demoAppointments = [
    {
      id: 'demo-appt-1',
      bookingCode: 'BK-DEMO-01',
      customerId: 'demo-cust-1',
      customerName: 'Aarav Mehta (Demo)',
      customerPhone: '+00 000 101 0001',
      customerEmail: 'demo.aarav@example.com',
      customerAddress: 'Demo Sector 17 Plaza Area',
      customerLat: 30.7415,
      customerLng: 76.7832,
      serviceId: 'ceramic-coating',
      serviceName: 'Ceramic Coating',
      packageName: 'Signature Multi-Layer Ceramic',
      vehicleType: 'Coupe / Sports',
      vehicleBrand: 'Porsche',
      vehicleModel: '911 Carrera',
      vehicleReg: 'DEMO-911',
      appointmentDate: fmt(today),
      timeSlot: '10:00 AM',
      durationMinutes: 240,
      status: 'In Progress',
      requirements: 'Demo booking: Focus on front bumper swirl removal.',
      internalNotes: 'Demo note: Bay 1 active.',
      estimatedAmount: 950,
      isDemo: true,
    },
    {
      id: 'demo-appt-2',
      bookingCode: 'BK-DEMO-02',
      customerId: 'demo-cust-2',
      customerName: 'Kabir Gill (Demo)',
      customerPhone: '+00 000 102 0002',
      customerEmail: 'demo.kabir@example.com',
      customerAddress: 'Demo Golf Links Avenue',
      customerLat: 30.7262,
      customerLng: 76.8012,
      serviceId: 'paint-protection-film',
      serviceName: 'Paint Protection Film (PPF)',
      packageName: 'High-Impact Front Track Pack',
      vehicleType: 'Coupe / Sports',
      vehicleBrand: 'BMW',
      vehicleModel: 'M4 Competition',
      vehicleReg: 'DEMO-M400',
      appointmentDate: fmt(tomorrow),
      timeSlot: '11:00 AM',
      durationMinutes: 180,
      status: 'Confirmed',
      requirements: 'Demo booking: Wrapped hood edges.',
      internalNotes: 'Demo note: Plotter film staged.',
      estimatedAmount: 1200,
      isDemo: true,
    },
    {
      id: 'demo-appt-3',
      bookingCode: 'BK-DEMO-03',
      customerId: 'demo-cust-3',
      customerName: 'Simran Kaur (Demo)',
      customerPhone: '+00 000 103 0003',
      customerEmail: 'demo.simran@example.com',
      customerAddress: 'Demo Lakeside Boulevard',
      customerLat: 30.7488,
      customerLng: 76.8141,
      serviceId: 'interior-deep-cleaning',
      serviceName: 'Interior Deep Cleaning',
      packageName: 'Cabin Deep Restoration',
      vehicleType: 'SUV',
      vehicleBrand: 'Mercedes-AMG',
      vehicleModel: 'G63',
      vehicleReg: 'DEMO-G63',
      appointmentDate: fmt(nextWeek),
      timeSlot: '02:00 PM',
      durationMinutes: 180,
      status: 'Pending',
      requirements: 'Demo booking: Matte Nappa leather care.',
      internalNotes: '',
      estimatedAmount: 350,
      isDemo: true,
    },
  ];

  for (const a of demoAppointments) {
    const { id: apptId, ...apptPayload } = a;
    batch.set(doc(db, 'appointments', apptId), {
      ...apptPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const slotKey = `${a.appointmentDate}_${a.timeSlot.replace(/[^a-zA-Z0-9]/g, '')}`;
    batch.set(doc(db, 'availability', slotKey), {
      date: a.appointmentDate,
      timeSlot: a.timeSlot,
      appointmentId: apptId,
      status: 'Booked',
      createdAt: serverTimestamp(),
    });
  }

  const demoQuotes = [
    {
      id: 'demo-quote-1',
      quoteNumber: 'QT-DEMO-201',
      customerId: 'demo-cust-2',
      customerName: 'Kabir Gill (Demo)',
      customerPhone: '+00 000 102 0002',
      vehicleInfo: 'BMW M4 Competition',
      items: [
        { description: 'High-Impact Front PPF (Demo)', quantity: 1, unitPrice: 1100, total: 1100 },
        { description: 'Headlight & Mirror Protection (Demo)', quantity: 1, unitPrice: 150, total: 150 },
      ],
      subtotal: 1250,
      discount: 50,
      taxRate: 18,
      taxAmount: 216,
      total: 1416,
      status: 'Sent',
      validUntil: fmt(nextWeek),
      notes: 'Demo quotation — edit prices in CRM to match your studio rate card.',
      isDemo: true,
    },
  ];

  for (const q of demoQuotes) {
    const { id: quoteId, ...quotePayload } = q;
    batch.set(doc(db, 'quotations', quoteId), {
      ...quotePayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const demoInvoices = [
    {
      id: 'demo-inv-1',
      invoiceNumber: 'INV-DEMO-1001',
      customerId: 'demo-cust-1',
      customerName: 'Aarav Mehta (Demo)',
      customerPhone: '+00 000 101 0001',
      customerEmail: 'demo.aarav@example.com',
      customerAddress: 'Demo Sector 17 Plaza Area',
      vehicleInfo: 'Porsche 911 Carrera',
      items: [
        { description: 'Signature Multi-Layer Ceramic (Demo)', quantity: 1, unitPrice: 950, total: 950 },
      ],
      subtotal: 950,
      discount: 0,
      taxRate: 18,
      taxAmount: 171,
      total: 1121,
      amountPaid: 1121,
      balanceDue: 0,
      paymentStatus: 'Paid',
      payments: [
        { id: 'pay-demo-1', amount: 1121, method: 'Card', date: fmt(today), reference: 'DEMO-TXN-881' },
      ],
      dueDate: fmt(today),
      notes: 'Demo paid invoice.',
      isDemo: true,
    },
    {
      id: 'demo-inv-2',
      invoiceNumber: 'INV-DEMO-1002',
      customerId: 'demo-cust-3',
      customerName: 'Simran Kaur (Demo)',
      customerPhone: '+00 000 103 0003',
      customerEmail: 'demo.simran@example.com',
      customerAddress: 'Demo Lakeside Boulevard',
      vehicleInfo: 'Mercedes-AMG G63',
      items: [
        { description: 'Multi-Stage Paint Correction (Demo)', quantity: 1, unitPrice: 650, total: 650 },
      ],
      subtotal: 650,
      discount: 0,
      taxRate: 18,
      taxAmount: 117,
      total: 767,
      amountPaid: 300,
      balanceDue: 467,
      paymentStatus: 'Partially Paid',
      payments: [
        { id: 'pay-demo-2', amount: 300, method: 'Bank Transfer', date: fmt(today), reference: 'DEMO-ADV-22' },
      ],
      dueDate: fmt(tomorrow),
      notes: 'Demo partially paid invoice.',
      isDemo: true,
    },
  ];

  for (const inv of demoInvoices) {
    const { id: invId, ...invPayload } = inv;
    batch.set(doc(db, 'invoices', invId), {
      ...invPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const demoInventory = [
    {
      id: 'demo-inv-item-1',
      name: '9H Graphene Ceramic Coating 50ml (Demo)',
      category: 'Ceramic Coatings',
      supplier: 'Demo Coatings Supply',
      quantity: 8,
      unit: 'bottles',
      minStockLevel: 4,
      purchasePrice: 95,
      notes: 'Demo inventory item.',
      isDemo: true,
    },
    {
      id: 'demo-inv-item-2',
      name: 'Self-Healing Gloss PPF Roll 60" (Demo)',
      category: 'PPF Films',
      supplier: 'Demo Film Corp',
      quantity: 2,
      unit: 'rolls',
      minStockLevel: 3,
      purchasePrice: 680,
      notes: 'Demo low-stock alert item.',
      isDemo: true,
    },
    {
      id: 'demo-inv-item-3',
      name: 'pH-Neutral Snow Foam 5L (Demo)',
      category: 'Wash Chemicals',
      supplier: 'Demo Auto Chem',
      quantity: 14,
      unit: 'jugs',
      minStockLevel: 5,
      purchasePrice: 42,
      notes: 'Demo wash stock.',
      isDemo: true,
    },
  ];

  for (const item of demoInventory) {
    const { id: itemId, ...itemPayload } = item;
    batch.set(doc(db, 'inventory', itemId), {
      ...itemPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'activities', 'demo-act-1'), {
    actorName,
    action: 'Loaded Demo Data',
    entityType: 'System',
    summary: 'Loaded labeled demonstration records across CRM modules',
    createdAt: serverTimestamp(),
  });

  await batch.commit();
}

export async function clearDemoCrmData(): Promise<void> {
  const collections = ['customers', 'leads', 'appointments', 'quotations', 'invoices', 'inventory'];
  for (const colName of collections) {
    const snap = await getDocs(query(collection(db, colName), where('isDemo', '==', true)));
    for (const d of snap.docs) {
      await deleteDoc(doc(db, colName, d.id));
    }
  }
  const availSnap = await getDocs(collection(db, 'availability'));
  for (const d of availSnap.docs) {
    const data = d.data() as { appointmentId?: string };
    if (data.appointmentId?.startsWith('demo-appt-')) {
      await deleteDoc(doc(db, 'availability', d.id));
    }
  }
}
