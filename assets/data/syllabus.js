/* =====================================================================
   Smart Up — chapter-wise syllabus data (academic year 2026–27)

   Status codes
     ok  : chapter list read from the official SCERT Kerala textbook PDF
           (samagra.kite.kerala.gov.in, English medium).
     new : new NCERT textbook written to NCF-SE 2023, cross-checked
           against more than one published source.
     cur : current NCERT rationalised edition (reprint 2025-26).
     chk : listed for guidance, so confirm the edition with Smart Up.

   Kerala Higher Secondary (Plus One / Plus Two) prescribes NCERT
   textbooks for most Science, Commerce and Humanities subjects.
   SCERT-authored Plus One books (e.g. Computer Science) were revised
   for 2026-27.
   ===================================================================== */
(function () {
  "use strict";

  /* ---------- shared NCERT books (used by CBSE and Kerala HSE) ---------- */
  const N = {
    phy11: [
      ["Part 1", ["Units and Measurements", "Motion in a Straight Line", "Motion in a Plane", "Laws of Motion", "Work, Energy and Power", "System of Particles and Rotational Motion", "Gravitation"]],
      ["Part 2", ["Mechanical Properties of Solids", "Mechanical Properties of Fluids", "Thermal Properties of Matter", "Thermodynamics", "Kinetic Theory", "Oscillations", "Waves"]]
    ],
    chem11: [
      ["Part 1", ["Some Basic Concepts of Chemistry", "Structure of Atom", "Classification of Elements and Periodicity in Properties", "Chemical Bonding and Molecular Structure", "Thermodynamics", "Equilibrium"]],
      ["Part 2", ["Redox Reactions", "Organic Chemistry – Some Basic Principles and Techniques", "Hydrocarbons"]]
    ],
    maths11: [
      ["Textbook", ["Sets", "Relations and Functions", "Trigonometric Functions", "Complex Numbers and Quadratic Equations", "Linear Inequalities", "Permutations and Combinations", "Binomial Theorem", "Sequences and Series", "Straight Lines", "Conic Sections", "Introduction to Three Dimensional Geometry", "Limits and Derivatives", "Statistics", "Probability"]]
    ],
    bio11: [
      ["Textbook", ["The Living World", "Biological Classification", "Plant Kingdom", "Animal Kingdom", "Morphology of Flowering Plants", "Anatomy of Flowering Plants", "Structural Organisation in Animals", "Cell: The Unit of Life", "Biomolecules", "Cell Cycle and Cell Division", "Photosynthesis in Higher Plants", "Respiration in Plants", "Plant Growth and Development", "Breathing and Exchange of Gases", "Body Fluids and Circulation", "Excretory Products and their Elimination", "Locomotion and Movement", "Neural Control and Coordination", "Chemical Coordination and Integration"]]
    ],
    phy12: [
      ["Part 1", ["Electric Charges and Fields", "Electrostatic Potential and Capacitance", "Current Electricity", "Moving Charges and Magnetism", "Magnetism and Matter", "Electromagnetic Induction", "Alternating Current", "Electromagnetic Waves"]],
      ["Part 2", ["Ray Optics and Optical Instruments", "Wave Optics", "Dual Nature of Radiation and Matter", "Atoms", "Nuclei", "Semiconductor Electronics: Materials, Devices and Simple Circuits"]]
    ],
    chem12: [
      ["Part 1", ["Solutions", "Electrochemistry", "Chemical Kinetics", "The d- and f-Block Elements", "Coordination Compounds"]],
      ["Part 2", ["Haloalkanes and Haloarenes", "Alcohols, Phenols and Ethers", "Aldehydes, Ketones and Carboxylic Acids", "Amines", "Biomolecules"]]
    ],
    maths12: [
      ["Part 1", ["Relations and Functions", "Inverse Trigonometric Functions", "Matrices", "Determinants", "Continuity and Differentiability", "Application of Derivatives"]],
      ["Part 2", ["Integrals", "Application of Integrals", "Differential Equations", "Vector Algebra", "Three Dimensional Geometry", "Linear Programming", "Probability"]]
    ],
    bio12: [
      ["Textbook", ["Sexual Reproduction in Flowering Plants", "Human Reproduction", "Reproductive Health", "Principles of Inheritance and Variation", "Molecular Basis of Inheritance", "Evolution", "Human Health and Disease", "Microbes in Human Welfare", "Biotechnology: Principles and Processes", "Biotechnology and its Applications", "Organisms and Populations", "Ecosystem", "Biodiversity and Conservation"]]
    ],
    acc11: [
      ["Part 1 · Financial Accounting I", ["Introduction to Accounting", "Theory Base of Accounting", "Recording of Transactions – I", "Recording of Transactions – II", "Bank Reconciliation Statement", "Trial Balance and Rectification of Errors", "Depreciation, Provisions and Reserves"]],
      ["Part 2 · Financial Accounting II", ["Financial Statements – I", "Financial Statements – II"]]
    ],
    bst11: [
      ["Textbook", ["Nature and Purpose of Business", "Forms of Business Organisation", "Private, Public and Global Enterprises", "Business Services", "Emerging Modes of Business", "Social Responsibilities of Business and Business Ethics", "Sources of Business Finance", "Small Business and Entrepreneurship", "Internal Trade", "International Business"]]
    ],
    acc12: [
      ["Part 1 · Partnership Accounts", ["Accounting for Partnership: Basic Concepts", "Reconstitution of a Partnership Firm – Admission of a Partner", "Reconstitution of a Partnership Firm – Retirement/Death of a Partner", "Dissolution of Partnership Firm"]],
      ["Part 2 · Company Accounts and Analysis", ["Accounting for Share Capital", "Issue and Redemption of Debentures", "Financial Statements of a Company", "Analysis of Financial Statements", "Accounting Ratios", "Cash Flow Statement"]]
    ],
    bst12: [
      ["Part 1 · Principles and Functions of Management", ["Nature and Significance of Management", "Principles of Management", "Business Environment", "Planning", "Organising", "Staffing", "Directing", "Controlling"]],
      ["Part 2 · Business Finance and Marketing", ["Financial Management", "Financial Markets", "Marketing", "Consumer Protection"]]
    ],
    stats: ["Introduction", "Collection of Data", "Organisation of Data", "Presentation of Data", "Measures of Central Tendency", "Correlation", "Index Numbers", "Use of Statistical Tools"],
    micro: ["Introduction", "Theory of Consumer Behaviour", "Production and Costs", "The Theory of the Firm under Perfect Competition", "Market Equilibrium"],
    macro: ["Introduction", "National Income Accounting", "Money and Banking", "Determination of Income and Employment", "Government Budget and the Economy", "Open Economy Macroeconomics"],
    ied: ["Indian Economy on the Eve of Independence", "Indian Economy 1950–1990", "Liberalisation, Privatisation and Globalisation: An Appraisal", "Human Capital Formation in India", "Rural Development", "Employment: Growth, Informalisation and Other Issues", "Environment and Sustainable Development", "Comparative Development Experiences of India and its Neighbours"],
    pol11: [
      ["Indian Constitution at Work", ["Constitution: Why and How?", "Rights in the Indian Constitution", "Election and Representation", "Executive", "Legislature", "Judiciary", "Federalism", "Local Governments", "Constitution as a Living Document", "The Philosophy of the Constitution"]],
      ["Political Theory", ["Political Theory: An Introduction", "Freedom", "Equality", "Social Justice", "Rights", "Citizenship", "Nationalism", "Secularism"]]
    ],
    pol12: [
      ["Contemporary World Politics", ["The End of Bipolarity", "New Centres of Power", "Contemporary South Asia", "International Organisations", "Security in the Contemporary World", "Environment and Natural Resources", "Globalisation"]],
      ["Politics in India since Independence", ["Challenges of Nation Building", "Era of One-Party Dominance", "Politics of Planned Development", "India's External Relations", "Challenges to and Restoration of the Congress System", "The Crisis of Democratic Order", "Regional Aspirations", "Recent Developments in Indian Politics"]]
    ],
    his12: [
      ["Themes in Indian History – I", ["Bricks, Beads and Bones: The Harappan Civilisation", "Kings, Farmers and Towns: Early States and Economies", "Kinship, Caste and Class: Early Societies", "Thinkers, Beliefs and Buildings: Cultural Developments"]],
      ["Themes in Indian History – II", ["Through the Eyes of Travellers", "Bhakti–Sufi Traditions", "An Imperial Capital: Vijayanagara", "Peasants, Zamindars and the State"]],
      ["Themes in Indian History – III", ["Colonialism and the Countryside", "Rebels and the Raj", "Mahatma Gandhi and the Nationalist Movement", "Framing the Constitution"]]
    ]
  };

  const K = "kerala", C = "cbse";
  const SCERT = "SCERT Kerala";
  const NCERT = "NCERT";

  /* b: board · c: class · s: stream (Plus One/Two only) · sub: short subject key
     t: textbook title · pub: publisher/edition · st: status · parts: [label, chapters[]] */
  const books = [
    /* =================== KERALA · CLASS 7 (2024 revised) =================== */
    { b: K, c: 7, sub: "Science", t: "Basic Science", pub: SCERT + " · 2024 revised", st: "ok", parts: [
      ["Part 1", ["Towards a Hundredfold Yield", "Acids and Bases", "The World of Electricity", "When Light Reflects", "Human Body: A Wonder – Digestion and Respiration"]],
      ["Part 2", ["Heat in Everyday Life", "Human Body: A Wonder – Circulation, Excretion and Nervous Coordination", "Wonders of Sky", "Hurt not the Environment", "Safe Food"]]
    ]},
    { b: K, c: 7, sub: "Maths", t: "Mathematics", pub: SCERT + " · 2024 revised", st: "ok", parts: [
      ["Part 1", ["Parallel Lines", "Fractions", "Triangles", "Reciprocals", "Decimal Methods", "Ratio", "Shorthand Math"]],
      ["Part 2", ["Repeated Multiplication", "Number Relations", "Area of Triangles", "Squares and Right Triangles", "Algebra", "Percents"]]
    ]},
    { b: K, c: 7, sub: "Social", t: "Social Science", pub: SCERT + " · 2024 revised", st: "ok", parts: [
      ["Part 1", ["Medieval India", "Medieval India: Cultural Movements", "Constitution: Path and Guiding Light", "From Injustice to Justice", "Our Earth", "Indian Subcontinent", "From Food Production to Food Security"]],
      ["Part 2", ["Power to the People", "Maps and Technology to Know the Earth", "Budget: The True Record of Development", "Against Discrimination", "The Foundation Stones of History"]]
    ]},

    /* =================== KERALA · CLASS 8 (2025 revised) =================== */
    { b: K, c: 8, sub: "Maths", t: "Mathematics", pub: SCERT + " · 2025 revised", st: "ok", parts: [
      ["Part 1", ["Squares", "Equal Triangles", "Square Identities", "Polygons", "Solutions of Equations", "New Numbers", "Bisectors"]],
      ["Part 2", ["Ratio", "Circles", "Decimal Forms", "Parallelograms", "Trapeziums", "Statistics"]]
    ]},
    { b: K, c: 8, sub: "Science", t: "Basic Science", pub: SCERT + " · 2025 revised", st: "ok", parts: [
      ["Part 1", ["Measurement and Units", "Motion and Force", "Pressure", "Chemistry of Changes", "Elements and Compounds", "Metals and Non-Metals", "Let's Cultivate and Reap Goodness", "Origin of Life, Origin of Living Things", "Cells and Cell Clusters"]],
      ["Part 2", ["Static Electricity", "Magnetism and Electricity", "Spherical Mirrors", "Acids, Bases, Salts", "Water", "Chemistry of Matter", "Tree of Life", "The Beauty of Diversity", "Cells that Become Daughter Cells"]]
    ]},
    { b: K, c: 8, sub: "Social", t: "Social Science", pub: SCERT + " · 2025 revised", st: "ok", parts: [
      ["Part 1", ["Invasion and Resistance", "Towards the Emergence of the National Movement", "Movements of the Earth: Rotation and Revolution", "Basic Economic Problems and the Economy", "Constitution of India: Rights and Duties", "Resource Utilisation and Sustainability", "Media and Social Reflections"]],
      ["Part 2", ["National Movement and Kerala", "Democracy: Meaning and Scope", "Europe on the World Map", "Feudalism and the Medieval World", "Agricultural Sector and Innovative Trends", "Building New Nations"]]
    ]},

    /* =================== KERALA · CLASS 9 (2024 revised) =================== */
    { b: K, c: 9, sub: "Physics", t: "Physics", pub: SCERT + " · 2024 revised", st: "ok", parts: [
      ["Part 1", ["Refraction of Light", "Equations of Motion", "Laws of Motion", "Gravitation"]],
      ["Part 2", ["Buoyant Force", "Work and Energy", "Electric Current", "Sound"]]
    ]},
    { b: K, c: 9, sub: "Chemistry", t: "Chemistry", pub: SCERT + " · 2024 revised", st: "ok", parts: [
      ["Part 1", ["Structure of Atom", "Periodic Table", "Chemical Bonding", "Redox Reactions"]],
      ["Part 2", ["Chemical Kinetics", "Solutions", "Non Metals", "Organic Chemistry"]]
    ]},
    { b: K, c: 9, sub: "Maths", t: "Mathematics", pub: SCERT + " · 2024 revised", st: "ok", parts: [
      ["Part 1", ["Pairs of Equations", "New Numbers", "Parallel Lines", "Multiplication Identities", "Irrational Multiplication", "Similar Triangles", "Negative Numbers"]],
      ["Part 2", ["Circle Measures", "Real Numbers", "Polynomials", "Parts of Circles", "Prisms", "Polynomial Pictures", "Proportion", "Statistics"]]
    ]},
    { b: K, c: 9, sub: "Biology", t: "Biology", pub: SCERT + " · 2024 revised", st: "ok", parts: [
      ["Part 1", ["To Life Processes", "Digestion and Transport of Nutrients", "Respiration and Excretion"]],
      ["Part 2", ["Behind Movements", "Reproductive Health", "Classification"]]
    ]},
    { b: K, c: 9, sub: "Social I", t: "Social Science I", pub: SCERT + " · 2024 revised", st: "ok", parts: [
      ["Part 1", ["Moving Forward from the Stone Age", "Ideas and Early States", "Land Grants and the Indian Society", "Distribution of Power in the Indian Constitution", "Demographic Trends in India"]],
      ["Part 2", ["From the Land of Cholas to Delhi", "Extension of Democracy through Institutions", "Towards a Gender-Neutral Society"]]
    ]},
    { b: K, c: 9, sub: "Social II", t: "Social Science II", pub: SCERT + " · 2024 revised", st: "ok", parts: [
      ["Part 1", ["On the Roof of the World", "In the Expansive Plain", "Plateau where the Earth's History Slumbers", "Human Resources for National Development"]],
      ["Part 2", ["Indian Economy Through Various Sectors", "Price and Market", "Through the Sandy Expanse", "Along the Coasts"]]
    ]},

    /* =================== KERALA · CLASS 10 (2025 revised) =================== */
    { b: K, c: 10, sub: "Physics", t: "Physics", pub: SCERT + " · 2025 revised", st: "ok", parts: [
      ["Part 1", ["Sound Waves", "Lenses", "The World of Colours and Vision", "Magnetic Effect of Electric Current"]],
      ["Part 2", ["Electric Energy: Consumption and Conservation", "Electromagnetic Induction in Daily Life", "Mechanical Advantage in Action"]]
    ]},
    { b: K, c: 10, sub: "Chemistry", t: "Chemistry", pub: SCERT + " · 2025 revised", st: "ok", parts: [
      ["Part 1", ["Nomenclature of Organic Compounds and Isomerism", "Chemical Reactions of Organic Compounds", "Periodic Table and Electron Configuration", "Gas Laws and Mole Concept"]],
      ["Part 2", ["Electrochemistry", "Metals", "Some Compounds of Industrial Importance"]]
    ]},
    { b: K, c: 10, sub: "Biology", t: "Biology", pub: SCERT + " · 2025 revised", st: "ok", parts: [
      ["Part 1", ["Genetics of Life", "Paths of Evolution", "Behind Sensations"]],
      ["Part 2", ["Chemoreception in Organisms", "Immunity and Healthcare", "Biology and Technology"]]
    ]},
    { b: K, c: 10, sub: "Maths", t: "Mathematics", pub: SCERT + " · 2025 revised", st: "ok", parts: [
      ["Part 1", ["Arithmetic Sequences", "Circles and Angles", "Arithmetic Sequences and Algebra", "Mathematics of Chance", "Second Degree Equations", "Trigonometry", "Coordinates"]],
      ["Part 2", ["Tangents", "Polynomials and Equations", "Circles and Lines", "Geometry and Algebra", "Solids", "Statistics"]]
    ]},
    { b: K, c: 10, sub: "Social I", t: "Social Science I", pub: SCERT + " · 2025 revised", st: "ok", parts: [
      ["Part 1", ["Humanism", "Liberty, Equality, Fraternity", "Social Analysis: Through Sociological Imagination", "Wealth and the World", "Public Opinion in Democracy"]],
      ["Part 2", ["Mass Movement for Freedom", "The Glimpses of Free India", "Democracy: An Indian Experience", "Know the Indian Social System"]]
    ]},
    { b: K, c: 10, sub: "Social II", t: "Social Science II", pub: SCERT + " · 2025 revised", st: "ok", parts: [
      ["Part 1", ["Weather and Climate", "Climatic Regions and Climate Change", "From the Rainy Forests to the Land of Permafrost", "Consumer: Rights and Protection", "Money and Economy"]],
      ["Part 2", ["The Changing Earth", "Indian Economy: Growth and Transformation", "Towards Sustainability"]]
    ]},

    /* =================== KERALA · PLUS ONE (Class 11) =================== */
    { b: K, c: 11, s: "sci", sub: "Physics", t: "Physics", pub: NCERT + " (prescribed by Kerala HSE)", st: "chk", parts: N.phy11 },
    { b: K, c: 11, s: "sci", sub: "Chemistry", t: "Chemistry", pub: NCERT + " (prescribed by Kerala HSE)", st: "chk", parts: N.chem11 },
    { b: K, c: 11, s: "sci", sub: "Maths", t: "Mathematics", pub: NCERT + " (prescribed by Kerala HSE)", st: "chk", parts: N.maths11 },
    { b: K, c: 11, s: "sci", sub: "Biology", t: "Biology (Botany & Zoology)", pub: NCERT + " (prescribed by Kerala HSE)", st: "chk", parts: N.bio11 },
    { b: K, c: 11, s: "sci", sub: "Comp. Sci.", t: "Computer Science", pub: SCERT + " · 2026 revised", st: "ok", parts: [
      ["Textbook", ["Introduction to Computing", "Data Representation and Boolean Algebra", "Computer System Organisation", "Getting Started with Python", "Python Fundamentals", "Control Statements", "Functions and Modules", "Strings in Python", "Lists", "Tuples", "Dictionaries and Sets", "Sorting and Searching", "Computers and Society"]]
    ]},
    { b: K, c: 11, s: "com", sub: "Accountancy", t: "Accountancy", pub: NCERT + " (prescribed by Kerala HSE)", st: "chk", parts: N.acc11 },
    { b: K, c: 11, s: "com", sub: "Business", t: "Business Studies", pub: NCERT + " (prescribed by Kerala HSE)", st: "chk", parts: N.bst11 },
    { b: K, c: 11, s: "com", sub: "Economics", t: "Economics", pub: NCERT + " (prescribed by Kerala HSE)", st: "chk", parts: [["Statistics for Economics", N.stats], ["Indian Economic Development", N.ied]] },
    { b: K, c: 11, s: "hum", sub: "Economics", t: "Economics", pub: NCERT + " (prescribed by Kerala HSE)", st: "chk", parts: [["Statistics for Economics", N.stats], ["Indian Economic Development", N.ied]] },
    { b: K, c: 11, s: "hum", sub: "Pol. Science", t: "Political Science", pub: NCERT + " (prescribed by Kerala HSE)", st: "chk", parts: N.pol11 },

    /* =================== KERALA · PLUS TWO (Class 12) =================== */
    { b: K, c: 12, s: "sci", sub: "Physics", t: "Physics", pub: NCERT + " (prescribed by Kerala HSE)", st: "cur", parts: N.phy12 },
    { b: K, c: 12, s: "sci", sub: "Chemistry", t: "Chemistry", pub: NCERT + " (prescribed by Kerala HSE)", st: "cur", parts: N.chem12 },
    { b: K, c: 12, s: "sci", sub: "Maths", t: "Mathematics", pub: NCERT + " (prescribed by Kerala HSE)", st: "cur", parts: N.maths12 },
    { b: K, c: 12, s: "sci", sub: "Biology", t: "Biology (Botany & Zoology)", pub: NCERT + " (prescribed by Kerala HSE)", st: "cur", parts: N.bio12 },
    { b: K, c: 12, s: "com", sub: "Accountancy", t: "Accountancy", pub: NCERT + " (prescribed by Kerala HSE)", st: "chk", parts: N.acc12 },
    { b: K, c: 12, s: "com", sub: "Business", t: "Business Studies", pub: NCERT + " (prescribed by Kerala HSE)", st: "chk", parts: N.bst12 },
    { b: K, c: 12, s: "com", sub: "Economics", t: "Economics", pub: NCERT + " · reprint 2025-26 (on Samagra)", st: "ok", parts: [["Introductory Microeconomics", N.micro], ["Introductory Macroeconomics", N.macro]] },
    { b: K, c: 12, s: "hum", sub: "Economics", t: "Economics", pub: NCERT + " · reprint 2025-26 (on Samagra)", st: "ok", parts: [["Introductory Microeconomics", N.micro], ["Introductory Macroeconomics", N.macro]] },
    { b: K, c: 12, s: "hum", sub: "Pol. Science", t: "Political Science", pub: NCERT + " (prescribed by Kerala HSE)", st: "chk", parts: N.pol12 },
    { b: K, c: 12, s: "hum", sub: "History", t: "History", pub: NCERT + " (prescribed by Kerala HSE)", st: "chk", parts: N.his12 },

    /* =================== CBSE · CLASS 7 (new NCERT) =================== */
    { b: C, c: 7, sub: "Science", t: "Curiosity", pub: NCERT + " · NCF-SE 2023", st: "new", parts: [
      ["Textbook", ["The Ever-Evolving World of Science", "Exploring Substances: Acidic, Basic, and Neutral", "Electricity: Circuits and their Components", "The World of Metals and Non-metals", "Changes Around Us: Physical and Chemical", "Adolescence: A Stage of Growth and Change", "Heat Transfer in Nature", "Measurement of Time and Motion", "Life Processes in Animals", "Life Processes in Plants", "Light: Shadows and Reflections", "Earth, Moon, and the Sun"]]
    ]},
    { b: C, c: 7, sub: "Maths", t: "Ganita Prakash", pub: NCERT + " · NCF-SE 2023", st: "new", parts: [
      ["Part 1", ["Large Numbers Around Us", "Arithmetic Expressions", "A Peek Beyond the Point", "Expressions using Letter-Numbers", "Parallel and Intersecting Lines", "Number Play", "A Tale of Three Intersecting Lines", "Working with Fractions"]],
      ["Part 2", ["Geometric Twins", "Operations with Integers", "Finding Common Ground", "Another Peek Beyond the Point", "Connecting the Dots", "Constructions and Tilings", "Finding the Unknown"]]
    ]},
    { b: C, c: 7, sub: "Social", t: "Exploring Society: India and Beyond", pub: NCERT + " · NCF-SE 2023", st: "new", parts: [
      ["Part 1", ["Geographical Diversity of India", "Understanding the Weather", "Climates of India", "New Beginnings: Cities and States", "The Rise of Empires", "The Age of Reorganisation", "The Gupta Era: An Age of Tireless Creativity", "How the Land Becomes Sacred", "From the Rulers to the Ruled: Types of Governments", "The Constitution of India — An Introduction", "From Barter to Money", "Understanding Markets"]],
      ["Part 2", ["The Story of Indian Farming", "India and Her Neighbours", "Empires and Kingdoms: 6th to 10th Centuries", "Turning Tides: 11th and 12th Centuries", "India, a Home to Many", "The State, the Government, and You", "Infrastructure: Engine of India's Development", "Banks and the Magic of Finance"]]
    ]},

    /* =================== CBSE · CLASS 8 (new NCERT) =================== */
    { b: C, c: 8, sub: "Science", t: "Curiosity", pub: NCERT + " · NCF-SE 2023", st: "new", parts: [
      ["Textbook", ["Exploring the Investigative World of Science", "The Invisible Living World: Beyond Our Naked Eye", "Health: The Ultimate Treasure", "Electricity: Magnetic and Heating Effects", "Exploring Forces", "Pressure, Winds, Storms, and Cyclones", "Particulate Nature of Matter", "Nature of Matter: Elements, Compounds, and Mixtures", "The Amazing World of Solutes, Solvents, and Solutions", "Light: Mirrors and Lenses", "Keeping Time with the Skies", "How Nature Works in Harmony", "Our Home: Earth, a Unique Life Sustaining Planet"]]
    ]},
    { b: C, c: 8, sub: "Maths", t: "Ganita Prakash", pub: NCERT + " · NCF-SE 2023", st: "new", parts: [
      ["Part 1", ["A Square and A Cube", "Power Play", "A Story of Numbers", "Quadrilaterals", "Number Play", "We Distribute, Yet Things Multiply", "Proportional Reasoning – 1"]],
      ["Part 2", ["Fractions in Disguise", "The Baudhāyana-Pythagoras Theorem", "Proportional Reasoning – 2", "Exploring Some Geometric Themes", "Tales by Dots and Lines", "Algebra Play", "Area"]]
    ]},
    { b: C, c: 8, sub: "Social", t: "Exploring Society: India and Beyond", pub: NCERT + " · NCF-SE 2023", st: "new", parts: [
      ["Part 1", ["Natural Resources and Their Use", "Reshaping India's Political Map", "The Rise of the Marathas", "The Colonial Era in India", "Universal Franchise and India's Electoral System", "The Parliamentary System: Legislature and Executive", "Factors of Production"]],
      ["Part 2", ["World Geography: Some Glimpses", "India's Long Road to Independence", "A Journey Through Indian Architecture", "The Role of the Judiciary in Our Society", "Citizenship: Rights and Duties", "Dynamics of Population", "India's Urban Landscape", "Cultural Currents: 13th to 17th Centuries"]]
    ]},

    /* =================== CBSE · CLASS 9 (new NCERT, 2026-27) =================== */
    { b: C, c: 9, sub: "Science", t: "Exploration", pub: NCERT + " · new for 2026-27", st: "new", parts: [
      ["Textbook", ["Exploration: Entering the World of Secondary Science", "Cell: The Building Block of Life", "Tissues in Action", "Describing Motion Around Us", "Exploring Mixtures and Their Separation", "How Forces Affect Motion", "Work, Energy and Simple Machines", "Journey Inside the Atom", "Atomic Foundations of Matter", "Sound Waves: Characteristics and Applications", "Reproduction: How Life Continues", "Patterns in Life: Diversity and Classification", "Earth as a System: Energy, Matter, and Life"]]
    ]},
    { b: C, c: 9, sub: "Maths", t: "Ganita Manjari", pub: NCERT + " · new for 2026-27", st: "new", parts: [
      ["Part 1", ["Orienting Yourself: The Use of Coordinates", "Introduction to Linear Polynomials", "The World of Numbers", "Exploring Algebraic Identities", "I'm Up and Down, and Round and Round", "Measuring Space: Perimeter and Area", "The Mathematics of Maybe: Introduction to Probability", "Predicting What Comes Next: Exploring Sequences and Progressions"]],
      ["Part 2", ["Propositions and their Converses", "How Quantities Combine: Understanding Data", "The World of Algorithms", "Quadrilaterals", "Two Variables, One Line", "Math of Space: Surface Area and Volume"]]
    ]},
    { b: C, c: 9, sub: "Social", t: "Understanding Society: India and Beyond", pub: NCERT + " · new for 2026-27", st: "new", parts: [
      ["Part 1", ["Understanding Social Science", "Shaping of the Earth's Surface", "Atmosphere and Climate", "Early Humans and Beginning of Civilisation", "State and Society up to 1000 CE", "Democracy", "Elections", "Building Blocks in Economics: The Problem of Choice", "The Price Puzzle: What Drives the Market"]],
      ["Part 2", ["Oceans and Life", "Life on Earth", "Resistance and Resilience", "Governance and Public Policy", "Managing Your Personal Finances", "From Ideas to Startups"]]
    ]},

    /* =================== CBSE · CLASS 10 (rationalised NCERT) =================== */
    { b: C, c: 10, sub: "Science", t: "Science", pub: NCERT + " · rationalised", st: "cur", parts: [
      ["Textbook", ["Chemical Reactions and Equations", "Acids, Bases and Salts", "Metals and Non-metals", "Carbon and its Compounds", "Life Processes", "Control and Coordination", "How do Organisms Reproduce?", "Heredity", "Light – Reflection and Refraction", "The Human Eye and the Colourful World", "Electricity", "Magnetic Effects of Electric Current", "Our Environment"]]
    ]},
    { b: C, c: 10, sub: "Maths", t: "Mathematics", pub: NCERT + " · rationalised", st: "cur", parts: [
      ["Textbook", ["Real Numbers", "Polynomials", "Pair of Linear Equations in Two Variables", "Quadratic Equations", "Arithmetic Progressions", "Triangles", "Coordinate Geometry", "Introduction to Trigonometry", "Some Applications of Trigonometry", "Circles", "Areas Related to Circles", "Surface Areas and Volumes", "Statistics", "Probability"]]
    ]},
    { b: C, c: 10, sub: "Social", t: "Social Science", pub: NCERT + " · rationalised", st: "cur", parts: [
      ["History · India and the Contemporary World II", ["The Rise of Nationalism in Europe", "Nationalism in India", "The Making of a Global World", "The Age of Industrialisation", "Print Culture and the Modern World"]],
      ["Geography · Contemporary India II", ["Resources and Development", "Forest and Wildlife Resources", "Water Resources", "Agriculture", "Minerals and Energy Resources", "Manufacturing Industries", "Lifelines of National Economy"]],
      ["Political Science · Democratic Politics II", ["Power Sharing", "Federalism", "Gender, Religion and Caste", "Political Parties", "Outcomes of Democracy"]],
      ["Economics · Understanding Economic Development", ["Development", "Sectors of the Indian Economy", "Money and Credit", "Globalisation and the Indian Economy", "Consumer Rights"]]
    ]},

    /* =================== CBSE · CLASS 11 =================== */
    { b: C, c: 11, s: "sci", sub: "Physics", t: "Physics", pub: NCERT + " · rationalised", st: "cur", parts: N.phy11 },
    { b: C, c: 11, s: "sci", sub: "Chemistry", t: "Chemistry", pub: NCERT + " · rationalised", st: "cur", parts: N.chem11 },
    { b: C, c: 11, s: "sci", sub: "Maths", t: "Mathematics", pub: NCERT + " · rationalised", st: "cur", parts: N.maths11 },
    { b: C, c: 11, s: "sci", sub: "Biology", t: "Biology", pub: NCERT + " · rationalised", st: "cur", parts: N.bio11 },
    { b: C, c: 11, s: "com", sub: "Accountancy", t: "Accountancy", pub: NCERT + " · rationalised", st: "cur", parts: N.acc11 },
    { b: C, c: 11, s: "com", sub: "Business", t: "Business Studies", pub: NCERT + " · rationalised", st: "chk", parts: N.bst11 },
    { b: C, c: 11, s: "com", sub: "Economics", t: "Economics", pub: NCERT + " · rationalised", st: "cur", parts: [["Statistics for Economics", N.stats], ["Introductory Microeconomics", N.micro]] },
    { b: C, c: 11, s: "hum", sub: "Economics", t: "Economics", pub: NCERT + " · rationalised", st: "cur", parts: [["Statistics for Economics", N.stats], ["Introductory Microeconomics", N.micro]] },
    { b: C, c: 11, s: "hum", sub: "Pol. Science", t: "Political Science", pub: NCERT + " · rationalised", st: "cur", parts: N.pol11 },

    /* =================== CBSE · CLASS 12 =================== */
    { b: C, c: 12, s: "sci", sub: "Physics", t: "Physics", pub: NCERT + " · rationalised", st: "cur", parts: N.phy12 },
    { b: C, c: 12, s: "sci", sub: "Chemistry", t: "Chemistry", pub: NCERT + " · rationalised", st: "cur", parts: N.chem12 },
    { b: C, c: 12, s: "sci", sub: "Maths", t: "Mathematics", pub: NCERT + " · rationalised", st: "cur", parts: N.maths12 },
    { b: C, c: 12, s: "sci", sub: "Biology", t: "Biology", pub: NCERT + " · rationalised", st: "cur", parts: N.bio12 },
    { b: C, c: 12, s: "com", sub: "Accountancy", t: "Accountancy", pub: NCERT + " · rationalised", st: "chk", parts: N.acc12 },
    { b: C, c: 12, s: "com", sub: "Business", t: "Business Studies", pub: NCERT + " · rationalised", st: "chk", parts: N.bst12 },
    { b: C, c: 12, s: "com", sub: "Economics", t: "Economics", pub: NCERT + " · rationalised", st: "cur", parts: [["Introductory Macroeconomics", N.macro], ["Indian Economic Development", N.ied]] },
    { b: C, c: 12, s: "hum", sub: "Economics", t: "Economics", pub: NCERT + " · rationalised", st: "cur", parts: [["Introductory Macroeconomics", N.macro], ["Indian Economic Development", N.ied]] },
    { b: C, c: 12, s: "hum", sub: "Pol. Science", t: "Political Science", pub: NCERT + " · rationalised", st: "chk", parts: N.pol12 },
    { b: C, c: 12, s: "hum", sub: "History", t: "History", pub: NCERT + " · rationalised", st: "chk", parts: N.his12 }
  ];

  const STATUS = {
    ok:  { label: "Checked · official SCERT PDF", cls: "ok" },
    new: { label: "New NCERT textbook", cls: "new" },
    cur: { label: "Current NCERT edition", cls: "" },
    chk: { label: "Confirm edition with Smart Up", cls: "chk" }
  };

  const COLORS = {
    Physics: "#5f2ea8", Chemistry: "#c98a1e", Biology: "#1f7a47", Maths: "#1650a8", Science: "#1f6b8f",
    Social: "#9a3b5b", "Social I": "#9a3b5b", "Social II": "#7a3b9a", Accountancy: "#24604f", Business: "#8a5a12",
    Economics: "#3d1a72", "Pol. Science": "#a1452a", History: "#6b4a2b", "Comp. Sci.": "#0d5c7a"
  };

  window.SU_SYLLABUS = { books, STATUS, COLORS, year: "2026–27" };
})();
