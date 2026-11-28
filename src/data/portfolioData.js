// Central content & media swap configuration for Bobby Kumar's portfolio.
// To swap any placeholder image or link, update the URLs below (e.g. '/images/nidar.jpg').

export const PHASES = [
  { id: 'hover', code: '00', label: 'HOVER', targetProgress: 0.0, range: [0.0, 0.15] },
  { id: 'airframe', code: '01', label: 'AIRFRAME', targetProgress: 0.235, range: [0.15, 0.32] },
  { id: 'aerodynamics', code: '02', label: 'AERODYNAMICS', targetProgress: 0.40, range: [0.32, 0.48] },
  { id: 'exploded-cad', code: '03', label: 'EXPLODED CAD', targetProgress: 0.57, range: [0.48, 0.66] },
  { id: 'avionics', code: '04', label: 'AVIONICS', targetProgress: 0.74, range: [0.66, 0.82] },
  { id: 'leadership', code: '05', label: 'LEADERSHIP', targetProgress: 0.875, range: [0.82, 0.93] },
  { id: 'comms', code: '06', label: 'COMMS', targetProgress: 0.985, range: [0.93, 1.0] }
];

export const PORTFOLIO_DATA = {
  profile: {
    name: 'Bobby Kumar',
    hudBrand: 'BOBBY KUMAR // AERO',
    locationTag: 'NIT DELHI • B.TECH AEROSPACE ENGINEERING • 28.81°N, 77.13°E',
    subhead:
      'Engineering custom UAV airframes, high-fidelity multi-part CAD assemblies, and researching GPS-denied autonomous flight.',
    email: 'Bokumar40@gmail.com',
    // SWAP WITH YOUR REAL LINKEDIN URL
    linkedinUrl: 'https://www.linkedin.com/in/bobby-kumar-aerospace-placeholder/',
    // Optional: drop your exported PDF into /public/Bobby_Kumar_Resume.pdf and set path below
    resumePdfPath: null,
    portraitSrc: null // SWAP IMAGE: Bobby Portrait
  },
  telemetryStrip: [
    'NIDAR 2025 IGNITE PRIZE (₹1 LAKH)',
    '50+ PART CAD ASSEMBLIES',
    'CGPA 7.36 / 10'
  ],
  mediaSlots: {
    nidar: {
      caption: '[SWAP IMAGE: NIDAR 2025 Prototype / Award Photo]',
      src: null,
      schematicType: 'nidar'
    },
    cfd: {
      caption: '[SWAP IMAGE: CFD / Airflow Streamline Plot]',
      src: null,
      schematicType: 'cfd'
    },
    steamEngine: {
      caption: '[SWAP IMAGE: Inventor Exploded View Render]',
      src: null,
      schematicType: 'steam'
    },
    cadathon: {
      caption: '[SWAP IMAGE: Event Photo]',
      src: null,
      schematicType: 'event'
    },
    workshop: {
      caption: '[SWAP IMAGE: Workshop Photo]',
      src: null,
      schematicType: 'workshop'
    },
    portrait: {
      caption: '[SWAP IMAGE: Bobby Portrait]',
      src: null
    }
  },
  subsystems: [
    {
      id: 'airframe',
      pinCode: '01',
      name: 'Airframe',
      category: 'CAD / CAM',
      detail: 'Fusion 360, Autodesk Inventor',
      subDetail: 'Parametric multi-part assemblies & structural airframes',
      anchorKey: 'airframe'
    },
    {
      id: 'flightController',
      pinCode: '02',
      name: 'Flight Controller PCB',
      category: 'PROGRAMMING',
      detail: 'Python, C, C++',
      subDetail: 'Current focus: GPS-Denied UAV Systems',
      anchorKey: 'flightController'
    },
    {
      id: 'motorsChassis',
      pinCode: '03',
      name: 'Motors & Chassis',
      category: 'HARDWARE & MFG',
      detail: 'FDM 3D Printing, Soldering, Drone/UAV Assembly',
      subDetail: 'Propulsion integration & rapid prototyping',
      anchorKey: 'motorsChassis'
    },
    {
      id: 'telemetry',
      pinCode: '04',
      name: 'Telemetry Module',
      category: 'ANALYSIS & DOCS',
      detail: 'LaTeX, Excel, PowerPoint',
      subDetail: 'Technical reporting, data reduction & flight telemetry',
      anchorKey: 'telemetry'
    }
  ],
  education: {
    university: 'National Institute of Technology Delhi (NIT Delhi)',
    degree: 'B.Tech Aerospace Engineering (2024–Present)',
    cgpa: 'CGPA: 7.36 / 10.0 (till 4th Sem)',
    coursework: [
      'Fluid Dynamics',
      'Thermodynamics',
      'Aerodynamics',
      'Materials Science',
      'Engineering Graphics',
      'Calculus & Differential Equations'
    ],
    earlier: [
      'Class XII (CBSE, 2023) — 81.6%',
      'Class X (CBSE, 2021) — 89.4%'
    ],
    schoolsFull: {
      xii: 'Govt. Co-ed Sr. Sec. School, Paschim Vihar (CBSE) | 2023 — 81.6% (Best Five)',
      x: 'Deepanshu Public School, Nangloi (CBSE) | 2021 — 89.4%'
    }
  },
  leadership: [
    {
      id: 'cadathon',
      badge: 'LEADERSHIP // OCT 2026',
      title: 'NIRMITI CADathon (Oct 2026)',
      description:
        'Organized a SOLIDWORKS-sponsored inter-college CAD speed-modeling competition with 46 participants from DTU, NSUT, GGSIPU, G.L. Bajaj, and more.',
      slotKey: 'cadathon',
      metrics: ['46 PARTICIPANTS', 'SOLIDWORKS SPONSORED', 'INTER-COLLEGE']
    },
    {
      id: 'workshop',
      badge: 'TEACHING // FEB 2026',
      title: 'Workshop Lead: CAD for Beginners (Feb 2026)',
      description:
        'Led a hands-on Fusion 360 workshop for aerospace & mechanical undergrads, mentoring 20+ participants from design to prototype.',
      slotKey: 'workshop',
      metrics: ['20+ MENTORED', 'FUSION 360', 'DESIGN-TO-PROTOTYPE']
    }
  ]
};
