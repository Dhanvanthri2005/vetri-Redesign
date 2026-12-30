import type {
  CustomerReview,
  GalleryItem,
  SalonService,
  ServiceCategory,
  Stylist,
} from "@/types/booking";

/**
 * SINGLE SOURCE OF TRUTH FOR SALON WHATSAPP & PHONE NUMBER
 * International format without '+' or spaces (used for https://wa.me/<number> links).
 */
export const SALON_WHATSAPP_NUMBER = "917810092064";

/**
 * SINGLE SOURCE OF TRUTH FOR VETRI SIGNATURE SALON
 * ---------------------------------------------------------------------------
 * Update your logo path, owner phone/WhatsApp number, address, Google Maps
 * embed URL, opening hours, services, team photos, and gallery images here.
 */
export const salonConfig = {
  brand: {
    name: "Vetri Signature Salon",
    shortName: "Vetri",
    monogram: "V",
    tagline: "Unisex Hair, Skin & Bridal Craft",
    heroHeadline: "Crafted for the quiet confidence you carry out the door.",
    heroSubheadline:
      "A neighbourhood sanctuary for men, women, and children—where precision cutting, gentle botanical care, and unhurried South Indian hospitality meet.",
    established: "Coimbatore · Tamil Nadu",
    storyTitle: "Why the name Vetri",
    storyParagraphs: [
      "In Tamil, Vetri means triumph—not the loud kind, but the quiet assurance of stepping into a wedding hall, a boardroom, or a Monday morning feeling completely yourself.",
      "Founded by master stylist Vetriselvan K. after twelve years across editorial studios in Tamil Nadu and Bengaluru, Vetri Signature Salon in Chettipalayam, Coimbatore was built to replace rushed assembly-line chairs with warm daylight, honest consultations, and formulations tuned for Indian hair textures and climate.",
      "From a toddler's calm first haircut to six-hour bridal prep with fresh malli poo, every chair here runs on unhurried timing and clinical-grade hygiene.",
    ],
  },

  contact: {
    // Derived from SALON_WHATSAPP_NUMBER above (+917810092064)
    phoneE164: `+${SALON_WHATSAPP_NUMBER}`,
    // Display format shown across the website
    phoneDisplay: "+91 78100 92064",
    // Digits only (country code + 10 digits, no '+' or spaces) for wa.me links
    whatsappDigits: SALON_WHATSAPP_NUMBER,
    email: "hello@vetrisignature.in",
    instagramHandle: "@vetrisignaturesalon",
    instagramUrl: "https://instagram.com/vetrisignaturesalon",
    googleReviewsUrl: "https://share.google/NnhP6d7zjeObCD6id",
    addressLine1: "Vel Nagar, Chettipalayam",
    addressLine2: "Coimbatore, Tamil Nadu – 641201",
    landmark: "Chettipalayam, Coimbatore",
    googleMapsEmbedUrl:
      "https://www.google.com/maps?q=Vetri+Signature+Salon+Chettipalayam+Coimbatore+641201&output=embed",
    siteUrl: "https://vetrisignature.in",
  },

  hours: [
    { days: "Tuesday – Friday", time: "10:00 AM – 8:30 PM" },
    { days: "Saturday – Sunday", time: "9:30 AM – 9:00 PM" },
    { days: "Monday", time: "11:00 AM – 7:00 PM (Limited Chairs)" },
  ],

  // Daily appointment slot grid shown in Step 2 of the booking wizard
  timeSlots: [
    "10:00 AM",
    "10:45 AM",
    "11:30 AM",
    "12:15 PM",
    "01:00 PM",
    "02:00 PM",
    "02:45 PM",
    "03:30 PM",
    "04:15 PM",
    "05:00 PM",
    "05:45 PM",
    "06:30 PM",
    "07:15 PM",
  ],

  images: {
    // Set to your custom logo file in /public/images/ if you replace the built-in SVG monogram
    customLogoUrl: "",
    heroInterior: "/images/hero-interior.jpg",
    aboutCraft: "/images/about-craft.jpg",
  },

  serviceCategories: [
    "Men",
    "Women",
    "Kids",
    "Bridal",
    "Skin",
    "Hair",
    "Spa",
  ] as ServiceCategory[],

  services: [
    // MEN
    {
      id: "men-signature-cut",
      name: "Signature Precision Cut & Wash",
      category: "Men",
      price: 550,
      durationMinutes: 45,
      description:
        "Tailored scissor-and-clipper silhouette, relaxing tea-tree cleanse, and matte finish styling.",
      featured: true,
    },
    {
      id: "men-beard-ritual",
      name: "Hot Towel Beard Sculpt & Line-Up",
      category: "Men",
      price: 350,
      durationMinutes: 30,
      description:
        "Warm eucalyptus compress, straight-razor cheek and neck line, and sandalwood beard oil.",
    },
    {
      id: "men-cut-beard-duo",
      name: "The Vetri Gentleman’s Duo",
      category: "Men",
      price: 800,
      durationMinutes: 60,
      description:
        "Complete haircut, wash, hot-towel beard sculpt, and a 10-minute neck and temple release.",
      featured: true,
    },
    {
      id: "men-grey-blending",
      name: "Natural Espresso Grey Blending",
      category: "Men",
      price: 1100,
      durationMinutes: 45,
      description:
        "Ammonia-free demi-permanent tone that softens greys gradually without harsh grow-out.",
    },

    // WOMEN
    {
      id: "women-editorial-cut",
      name: "Tailored Cut, Wash & Blowout",
      category: "Women",
      price: 1100,
      durationMinutes: 60,
      description:
        "Consultation for face frame and natural density, sulphate-free wash, and bouncy round-brush finish.",
      featured: true,
    },
    {
      id: "women-silk-blowdry",
      name: "Signature Silk Blowout & Waves",
      category: "Women",
      price: 750,
      durationMinutes: 45,
      description:
        "Heat-protected volume blowout or soft editorial waves built to last through humid evenings.",
    },
    {
      id: "women-brows-threading",
      name: "Precision Brow Shaping & Upper Lip",
      category: "Women",
      price: 200,
      durationMinutes: 20,
      description:
        "Gentle organic cotton threading mapped to your natural arch, finished with rosewater aloe gel.",
    },
    {
      id: "women-saree-drape",
      name: "Kanjeevaram Saree Draping & Pin-Up",
      category: "Women",
      price: 900,
      durationMinutes: 45,
      description:
        "Crisp box-pleating or classic floating pallu pinning for weddings, receptions, and family functions.",
    },

    // KIDS
    {
      id: "kids-first-cut",
      name: "Little One’s First Haircut (Under 5)",
      category: "Kids",
      price: 450,
      durationMinutes: 35,
      description:
        "Unhurried, calm chair time with gentle rounded shears and a keepsake lock envelope on request.",
      featured: true,
    },
    {
      id: "kids-junior-style",
      name: "Junior Cut & Tidy (Ages 5–12)",
      category: "Kids",
      price: 400,
      durationMinutes: 30,
      description:
        "Clean school-ready or weekend crop tailored for boys and girls, zero itch neck dusting.",
    },
    {
      id: "kids-festive-braid",
      name: "Festive Braids & Floral Styling",
      category: "Kids",
      price: 600,
      durationMinutes: 35,
      description:
        "Comfortable traditional or ribbon braids designed to stay neat through celebrations.",
    },

    // BRIDAL
    {
      id: "bridal-muhurtham",
      name: "Muhurtham Bridal Look (Hair, Draping & HD Glam)",
      category: "Bridal",
      price: 16500,
      durationMinutes: 180,
      description:
        "Skin-first luminous base, South Indian eye artistry, traditional malli poo jadai/bun, and saree draping.",
      featured: true,
    },
    {
      id: "bridal-reception",
      name: "Reception Soft-Glam & Hair Couture",
      category: "Bridal",
      price: 13500,
      durationMinutes: 150,
      description:
        "Modern editorial finish, custom textured chignon or Hollywood waves, and lash placement.",
    },
    {
      id: "bridal-groom",
      name: "Groom Editorial Prep & Clean-Up",
      category: "Bridal",
      price: 3800,
      durationMinutes: 90,
      description:
        "Precision cut, beard sculpting, de-tan facial polish, and matte shine-control grooming.",
    },
    {
      id: "bridal-trial",
      name: "Private Bridal Consultation & Look Trial",
      category: "Bridal",
      price: 3500,
      durationMinutes: 90,
      description:
        "One-on-one shade matching and hair silhouette test (100% redeemable against Muhurtham booking).",
    },

    // SKIN
    {
      id: "skin-botanical-glow",
      name: "Vetiver & Saffron Radiance Facial",
      category: "Skin",
      price: 2200,
      durationMinutes: 60,
      description:
        "Lymphatic sculpting massage, gentle enzyme polish, and cooling botanical mask for dullness.",
      featured: true,
    },
    {
      id: "skin-hydra-calm",
      name: "Barrier-Repair Hydra Clean-Up",
      category: "Skin",
      price: 1650,
      durationMinutes: 50,
      description:
        "Ultrasonic pore decongestion, hyaluronic infusion, and LED calm therapy for sensitive skin.",
    },
    {
      id: "skin-detan-ritual",
      name: "Coastal De-Tan Face & Neck Polish",
      category: "Skin",
      price: 950,
      durationMinutes: 35,
      description:
        "Kojic-oat gentle brightening pack that lifts sun-induced dullness without stripping moisture.",
    },

    // HAIR
    {
      id: "hair-balayage",
      name: "Hand-Painted Balayage & Gloss",
      category: "Hair",
      price: 5800,
      durationMinutes: 150,
      description:
        "Seamless warm espresso, caramel, or hazelnut ribbons with bond-protecting toner included.",
      featured: true,
    },
    {
      id: "hair-global-colour",
      name: "Ammonia-Free Global Root & Shine",
      category: "Hair",
      price: 3400,
      durationMinutes: 90,
      description:
        "Rich uniform coverage using plant-oil infused colour cream that leaves strands supple.",
    },
    {
      id: "hair-keratin-smooth",
      name: "Formaldehyde-Free Silk Keratin Therapy",
      category: "Hair",
      price: 4900,
      durationMinutes: 135,
      description:
        "Tames frizz and coastal humidity for up to 14 weeks while keeping natural movement intact.",
    },
    {
      id: "hair-olaplex-rebuild",
      name: "Bond-Building Repair Shot",
      category: "Hair",
      price: 1500,
      durationMinutes: 40,
      description:
        "Targeted disulphide bond restoration for heat-stressed or chemically treated lengths.",
    },

    // SPA
    {
      id: "spa-brass-kansa",
      name: "Warm Sesame & Kansa Scalp Ritual",
      category: "Spa",
      price: 1450,
      durationMinutes: 50,
      description:
        "Slow marma-point head, neck, and shoulder massage with infused hibiscus-brahmi oil and herbal steam.",
      featured: true,
    },
    {
      id: "spa-moroccan-mask",
      name: "Argan & Protein Deep Hair Spa",
      category: "Spa",
      price: 1850,
      durationMinutes: 55,
      description:
        "Micromist steam infusion to restore softness, slip, and natural bounce to dry ends.",
    },
    {
      id: "spa-pedicure",
      name: "Terracotta Clay Luxury Pedicure",
      category: "Spa",
      price: 1300,
      durationMinutes: 50,
      description:
        "Warm sea-salt soak, heel refinement, cuticle care, clay mask, and calf reflexology.",
    },
  ] as SalonService[],

  pillars: [
    {
      number: "01",
      title: "Unhurried 15-Minute Consultations",
      body: "Before scissors ever touch hair, we study your cowlicks, texture, and daily routine—so the cut grows out gracefully six weeks later.",
    },
    {
      number: "02",
      title: "Hospital-Grade Sterilisation",
      body: "Every metal comb, shear, and nipper passes through UV-C cabinets and autoclave pouches between guests. Zero shortcuts.",
    },
    {
      number: "03",
      title: "Tuned for Indian Climate & Texture",
      body: "Formulations chosen specifically for thick, wavy, and humidity-prone South Asian hair and melanin-rich skin.",
    },
    {
      number: "04",
      title: "Warm, Family-Friendly Calm",
      body: "No blaring club music or harsh fluorescent glare—just warm ivory plaster, good filter coffee, and patient hands for kids and elders alike.",
    },
  ],

  stylists: [
    {
      id: "vetriselvan",
      name: "Vetriselvan K.",
      role: "Founder & Creative Director",
      experience: "14 Years",
      specialty: "Precision Dry Cutting & Men’s Tailoring",
      bio: "Trained in London and Mumbai before opening Vetri in Chettipalayam, Coimbatore. Known for effortless bobs and low-maintenance silhouettes.",
      image: "/images/stylist-1.jpg",
      photoNote: "Owner Photo Slot: Founder / Creative Director",
    },
    {
      id: "nithya",
      name: "Nithya Sundaram",
      role: "Head of Bridal & Skin Craft",
      experience: "10 Years",
      specialty: "Muhurtham Bridal & Botanical Facials",
      bio: "Creates breathable, skin-true bridal finishes that look luminous both under mandapam lights and in natural afternoon photographs.",
      image: "/images/stylist-2.jpg",
      photoNote: "Owner Photo Slot: Bridal & Skin Specialist",
    },
    {
      id: "kavya",
      name: "Kavya Rajendran",
      role: "Senior Colourist & Kids Specialist",
      experience: "8 Years",
      specialty: "Dimensional Balayage & Gentle Kids’ Cuts",
      bio: "Blends warm espresso and caramel tones tailored to Indian undertones—and has a quiet knack for making nervous toddlers smile.",
      image: "/images/stylist-3.jpg",
      photoNote: "Owner Photo Slot: Senior Colourist",
    },
  ] as Stylist[],

  gallery: [
    {
      id: "gal-interior-main",
      title: "The Main Floor, Chettipalayam",
      category: "Interior",
      caption:
        "Travertine counters, brushed brass mirrors, and afternoon light filtering through raw linen.",
      image: "/images/hero-interior.jpg",
      aspect: "tall",
      photoNote: "Owner Photo Slot: Main Salon Floor",
    },
    {
      id: "gal-bridal",
      title: "Muhurtham Chignon & Fresh Malli Poo",
      category: "Transformations",
      caption:
        "Sculpted low knot anchored with fine brass pins and fresh jasmine buds.",
      image: "/images/gallery-bridal.jpg",
      aspect: "portrait",
      photoNote: "Owner Photo Slot: Bridal Hair Work",
    },
    {
      id: "gal-spa-suite",
      title: "Private Hair Spa & Scalp Sanctuary",
      category: "Interior",
      caption:
        "Quiet acoustic plaster walls and warm teak wash beds reserved for scalp and facial rituals.",
      image: "/images/gallery-interior-spa.jpg",
      aspect: "landscape",
      photoNote: "Owner Photo Slot: Spa Room Interior",
    },
    {
      id: "gal-mens",
      title: "Scissor-Over-Comb & Beard Sculpt",
      category: "Transformations",
      caption:
        "Natural textured crown paired with a crisp razor-edged cheek line.",
      image: "/images/gallery-grooming.jpg",
      aspect: "portrait",
      photoNote: "Owner Photo Slot: Men’s Grooming Work",
    },
    {
      id: "gal-craft-tools",
      title: "Tools of the Trade",
      category: "Interior",
      caption:
        "Cold-pressed hibiscus oils, Japanese steel shears, and freshly steamed linen towels.",
      image: "/images/about-craft.jpg",
      aspect: "portrait",
      photoNote: "Owner Photo Slot: Salon Details",
    },
  ] as GalleryItem[],

  reviews: [
    {
      id: "rev-1",
      author: "Meenakshi Balasubramanian",
      neighbourhood: "Chettipalayam",
      service: "Muhurtham Bridal Look & Trial",
      rating: 5,
      dateLabel: "November 2026",
      quote:
        "Nithya listened when I said I still wanted to look like myself in my wedding photos. My skin stayed luminous through six hours of homam smoke, and the malli poo bun didn't budge once.",
    },
    {
      id: "rev-2",
      author: "Aravindhan & Little Aarav",
      neighbourhood: "Podanur",
      service: "Gentleman’s Duo + Kids’ First Cut",
      rating: 5,
      dateLabel: "November 2026",
      quote:
        "Our three-year-old cried at two other salons before we found Kavya. She sat on the stool at eye level, let him hold a comb first, and finished the neatest cut in twenty calm minutes.",
    },
    {
      id: "rev-3",
      author: "Shruti Venkataraman",
      neighbourhood: "Sundarapuram",
      service: "Hand-Painted Balayage & Kansa Spa",
      rating: 5,
      dateLabel: "October 2026",
      quote:
        "Zero pushy upselling, and the brass kansa scalp ritual felt like visiting a quiet spa rather than a noisy mall salon. Even two months later, the caramel ribbons grow out effortlessly.",
    },
    {
      id: "rev-4",
      author: "Karthik Subramanian",
      neighbourhood: "Eachanari",
      service: "Signature Precision Cut & Beard",
      rating: 5,
      dateLabel: "October 2026",
      quote:
        "Vetriselvan actually worked with my natural cowlick instead of loading half a tub of wax. Easily the cleanest fades and sharpest hot-towel beard work in Coimbatore.",
    },
  ] as CustomerReview[],
};
