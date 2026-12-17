function isKeanCourse(code) {
  return typeof code === 'string' && /^[A-Z]+\s+\d{3,4}[A-Z]*$/i.test(code)
}

const courseCatalog = {
  "ACCT 2200": ["会计学原理 I", 3, "Principles of Accounting I"],
  "ACCT 2210": ["会计学原理 II", 3, "Principles of Accounting II"],
  "ACCT 3210": ["中级会计 I", 3, "Intermediate Accounting I"],
  "ACCT 3220": ["中级会计 II", 3, "Intermediate Accounting II"],
  "ACCT 3230": ["联邦所得税 I", 3, "Federal Income Tax I"],
  "ACCT 3231": ["联邦所得税 II", 3, "Federal Income Tax II"],
  "ACCT 3240": ["成本会计", 3, "Cost Accounting"],
  "ACCT 4210": ["高级会计", 3, "Advanced Accounting"],
  "ACCT 4245": ["会计信息系统", 3, "Accounting Information System （blan ket waiver of ACCT2232"],
  "ACCT 4990": ["审计学", 3, "Auditing"],
  "ACCT 4998": ["毕业论文", 3, "Senior Thesis (Major Elective)"],
  "AD 4121": ["推广设计", 3, "Promotional Design"],
  "AH 1700": ["艺术史：史前至中世纪", 3, "Art History: Middle Ages Humanities"],
  "AH 1701": ["艺术史：文艺复兴至现代", 3, "Art History: Renaissance to Modern or"],
  "AH 3740": ["现代艺术史", 3, "Art History - Modern Art"],
  "ARCH 1000": ["建筑简介", 3, "Intro to Architecture"],
  "ARCH 1101": ["城市规划与建筑", 4, "Studio 1:Urbanism and Architecture"],
  "ARCH 1102": ["建设与建筑", 4, "Studio 2:Construction and Architecture"],
  "ARCH 1201": ["建筑史", 3, "Architectural History"],
  "ARCH 1301": ["手绘技能 I", 3, "Representation 1:Hand Skills"],
  "ARCH 1302": ["手绘技能 II", 3, "Representation 2:Hand Skills"],
  "ARCH 1601": ["城市设计", 3, "Elements and Principles 1:Urban Design"],
  "ARCH 1602": ["形式理论", 3, "Elements and Principles 2: Formal"],
  "ARCH 2103": ["景观设计", 4, "Studio 3:Landscape"],
  "ARCH 2104": ["城市建筑", 6, "Studio 4:Urban Building"],
  "ARCH 2203": ["20 世纪及 21 世纪建筑史", 3, "History 3: 20 and 21 c. Architecture"],
  "ARCH 2204": ["古典及理性建筑史", 3, "History 4:Classical and Rational"],
  "ARCH 2303": ["手绘技能及数字技术 I", 3, "Representation 3:Hand and Digital"],
  "ARCH 2304": ["手绘技能及数字技术 II", 3, "Representation 4:Hand and"],
  "ARCH 2603": ["生态、环境与建筑伦理", 3, "Ecology, the Environment, and the"],
  "ARCH 3105": ["综合项目 I", 6, "Studio 5:Complex Program I"],
  "ARCH 3106": ["建筑游学", 6, "Studio 6:Travel: Rome and Union"],
  "ARCH 3205": ["古典与理性", 3, "History 5: Classical and Rational"],
  "ARCH 3206": ["文艺复兴及巴洛克建筑史", 3, "History 6: Renaissance and Baroque"],
  "ARCH 3401": ["结构 I", 3, "Structures 1"],
  "ARCH 4107": ["城市设计、规划与住房", 6, "Studio 7:Urban Design, Planning,"],
  "ARCH 4108": ["个人自选主题工作室课程", 6, "Studio 8:Optional Studio: Individual"],
  "ARCH 4207": ["城市及景观形态史", 3, "History 7: Urban and Landscape Forms"],
  "ARCH 4208": ["建筑史及理论研讨", 3, "History 8: History/Theory Seminar"],
  "ARCH 4402": ["结构 II", 3, "Structures 2"],
  "ARCH 4403": ["建筑系统", 3, "Building Systems 1"],
  "BCHM 4115": ["生物化学", 3, "Biochemistry Lecture"],
  "BCHM 4115L": ["生物化学实验", 1, "Biochemistry Lab"],
  "BIO 1000": ["生物学原理（实验科学）", 4, ""],
  "BIO 1300": ["普通生物学 I", 4, "General Biology I"],
  "BIO 1400": ["普通生物学 II：进化、生物多样性与生态学", 4, "General Biology II"],
  "BIO 2910": ["生物信息学基础", 3, "Essentials of Bioformatics"],
  "BIO 3315": ["微生物学", 3, "Microbiology Lecture"],
  "BIO 3315L": ["微生物学实验", 1, "Microbiology Lab"],
  "BIO 3709": ["遗传学", 4, "Principles of Genetics"],
  "BIO 4316": ["免疫学", 3, "Immunology Lecture"],
  "BIO 4316L": ["免疫学实验", 1, "Immunology Lab"],
  "BIO 4970": ["综合生物学研讨课", 3, "Seminar in Integrative Biology"],
  "BLAW 2051": ["国际商法 I", 3, "Business Law I"],
  "CHEM 1083": ["普通化学 I", 4, "Chemistry I"],
  "CHEM 1084": ["普通化学 II", 4, "Chemistry II"],
  "CHEM 2283": ["定量分析", 4, "Quantitative Analysis"],
  "CHEM 2491": ["无机化学", 3, "Inorganic Chemistry"],
  "CHEM 2581": ["有机化学 I（讲授）", 3, "Organic Chemistry I Lecture"],
  "CHEM 2581L": ["有机化学实验 I", 1, "Organic Chemistry Lab"],
  "CHEM 2582": ["有机化学 II", 3, "Organic Chemistry II Lecture"],
  "CHEM 2582L": ["有机化学实验 II", 1, "Organic Chemistry II Lab"],
  "CHEM 3284": ["仪器分析", 4, "Instrumental Method of Analysis"],
  "CHEM 3381": ["物理化学 I", 3, "Physical Chemistry I"],
  "CHEM 3382": ["物理化学 II", 3, "Physical Chemistry II"],
  "CHEM 3383": ["物理化学实验与习题课 I", 2, "Physical Chem Lab and Rec I"],
  "CHEM 3384": ["物理化学实验与习题课 II", 2, "Physical Chem Lab & Rec II"],
  "CHEM 4182": ["高级有机化学制备", 3, "Advanced Organic Preparations"],
  "CHEM 4481": ["高级无机化学", 3, "Advanced Inorganic Chem"],
  "CHEM 4483": ["无机化学实验", 3, "Inorganic Chemistry Lab (3000/4000)"],
  "CHEM 4908": ["化学研讨课", 3, "Seminar in Chemistry"],
  "COMM 1402": ["口语交流", 3, "Speech and Communication"],
  "COMM 2403": ["数字视频制作", 3, "Digital Video Production or COMM 3533 Social Media"],
  "COMM 2425": ["人际传播", 3, "Lower Free Elective*:  Interpersonal Comm"],
  "COMM 2503": ["大众传媒", null, "Mass Media"],
  "COMM 2920": ["新闻学导论", 3, "Lower Free Elective*:  Intro to Journalism"],
  "COMM 3510": ["说服传播", 3, "Upper Free Elective*:  Persuasion"],
  "COMM 3530": ["跨文化交流", null, "Communication Across Cultures"],
  "COMM 3590": ["商业与职业沟通", 3, "Bus & Professional Communication"],
  "COMM 3660": ["公共关系导论", 3, "Intro to Public Relations"],
  "COMM 3720": ["传播与媒体理论", 3, "Comm & Media Theory"],
  "COMM 3820": ["新闻素养", 3, "News Literacy or COMM 4660 Crisis Comm"],
  "COMM 3960": ["传播学议题", 3, "Issues in Communication"],
  "COMM 4620": ["公共关系写作", 3, "Public Relations Writing"],
  "COMM 4630": ["公共关系活动策划", 3, "PR Campaigns"],
  "COMM 4962": ["高年级研究研讨", 3, "Senior Research Seminar"],
  "CPS 1032": ["计算机应用", 3, "Microcomputer Applications"],
  "CPS 1231": ["计算机科学基础", 4, "Fundamentals of Computer Science"],
  "CPS 2231": ["计算机编程", 4, "Computer Programming"],
  "CPS 2232": ["数据结构", 4, "Data Structures"],
  "CPS 2390": ["计算机组成与体系结构", 3, "Computer Organization and Architecture"],
  "CPS 3250": ["计算机操作系统", 3, "Computer Operating Systems"],
  "CPS 3440": ["算法分析", 3, "Analysis of Algorithms"],
  "CPS 3962": ["面向对象分析与设计", 3, "Object Oriented Analysis and Design"],
  "CPS 4150": ["计算机架构", 4, "Computer Architecture"],
  "CPS 4222": ["网络原理", 3, "Principles of Networking"],
  "CPS 4951": ["高级项目", 3, "Senior Capstone"],
  "DSN 1100": ["设计与视觉文化导论", 3, "Intro to Design & Vis Culture Design Foundation"],
  "DSN 1101": ["视觉形式 I", 3, "Visual Form I Design Foundation"],
  "DSN 1102": ["视觉形式 II", 3, "Visual Form II"],
  "DSN 1103": ["视觉技法 I", 3, "Visual Techniques I Design Foundation"],
  "DSN 1104": ["视觉技法 II", 3, "Visual Techniques II"],
  "DSN 1200": ["世界设计 I", 3, ""],
  "DSN 1300": ["世界设计 II", 3, ""],
  "DSN 2200": ["可持续设计 II", 3, "Sustainable Design II Additional required"],
  "DSN 4000": ["设计批判视角", 3, "Critical Perspectives in Design"],
  "DSN 4006": ["设计专题：生产方法 II", 3, "ST: Production Methods II"],
  "DSN 4007": ["设计专题", 3, "3D or Immersive or Creative Coding"],
  "ECON 1020": ["经济学原理 I", 3, "Principles of Economics I"],
  "ECON 1021": ["经济学原理 II", 3, "Principles of Economics II"],
  "ECON 3000": ["贫困经济学", 3, "Challenges of Global Poverty （or ECON 3300 Money and Banking ）"],
  "ECON 3020": ["中级宏观经济学", 3, "Intermediate Macroeconomics"],
  "ECON 3021": ["中级微观经济学", 3, "Intermediate Microeconomics"],
  "ECON 3200": ["经济学计量方法", 3, "Quantitative Methods in Economics"],
  "ECON 3400": ["国际经济学", 3, "International Economics"],
  "ECON 4200": ["计量经济学导论", 3, "Introduction to Econometrics"],
  "ECON 4998": ["毕业论文", 3, "Senior Thesis (Major Elective)"],
  "ENG 1030": ["大学写作", 3, ""],
  "ENG 1300": ["非母语学生英文作文 I", 6, "College Composition for Non-Native Students I (counts as 6-credit free electives) I"],
  "ENG 1430": ["非母语学生英文作文 II", 6, "College Composition for Non-Native Students II (counts as 1030 and a 3-credit FE) II"],
  "ENG 2021": ["写作过程", 3, "Writing Process"],
  "ENG 2101": ["英语起源及结构", 3, "Structure&Origins of English"],
  "ENG 2403": ["世界文学", 3, "World Literature"],
  "ENG 3021": ["文化修辞 I", 3, "Cultural Rhetoric I"],
  "ENG 3029": ["语言及文学研究", 3, "Research in Language &Literature"],
  "ENG 3080": ["网络写作", 3, "Writing for Digital Spaces"],
  "ENG 3090": ["商务与专业写作", 3, "Bus & Pro Writing"],
  "ENG 3091": ["技术写作", 3, "Technical Writing"],
  "ENG 3101": ["语言学导论", 3, "Introduction to Linguistics"],
  "ENG 4817": ["高阶研讨会写作", 3, "Senior Seminar Writing"],
  "ENV 1100": ["环境科学基础", 4, "Foundations of Env Sci"],
  "ENV 2100": ["生态系统科学", 4, "Ecosystem Sci"],
  "ENV 3051": ["野外生物学：陆地系统", 4, "Field Biology: Terrestrial System"],
  "ENV 3100": ["环境土壤科学原理", 4, "Principles of Env Soil Science"],
  "ES 1101": ["地球地理系统导论", 4, "Intro to Earth Geog. Syst."],
  "ES 1200": ["地质学导论", 4, "Introduction to Geology2"],
  "ES 1300": ["气象学导论", 4, "Intro to Meteorology"],
  "ES 2101": ["地质水文系统", 4, "GeoHydro System"],
  "ES 2400": ["海洋学导论", 4, "Intro to Oceanography"],
  "ES 3101": ["大气系统", 4, "Atmospheric systems2"],
  "ESL 0303": ["学术口语演讲 I", 3, "Academic Oral Discourse I"],
  "ESL 0305": ["学术书面用语 I", 3, "Academic Written Discourse I"],
  "ESL 0403": ["学术口语演讲 II", 3, "Academic Oral Discourse II"],
  "ESL 0405": ["学术书面用语 II", 3, "Academic Written Discourse II"],
  "FA 2277": ["雕塑、造型与铸造", 3, "Sculpture, Modeling & Casting"],
  "FA 2288": ["家具制作 I", 3, "Furniture Making I"],
  "FIN 3310": ["基础金融 I", 3, "Corporate Finance I"],
  "FIN 3311": ["基础金融 II", 3, "Corporate Finance II II (blanket waiver of ACCT3280 Government and Fund Accounting)"],
  "FIN 3320": ["财务报表分析", 3, "Financial Statement Analysis"],
  "FIN 3345": ["创业金融", 3, "Entrepreneurial Finance"],
  "FIN 3350": ["国际商务金融", 3, "International Business Finance"],
  "FIN 3380": ["金融衍生品", 3, "Derivatives"],
  "FIN 4300": ["投资与投资组合管理", 3, "Investments & Portfolio Management"],
  "FIN 4310": ["金融机构与市场", 3, "Financial Institutions & Markets"],
  "FIN 4998": ["毕业论文", 3, "Senior Thesis (Major Elective)"],
  "GBUS 4320": ["可持续性全球商业", 3, "Sustainable Global Business & Technology"],
  "GBUS 4330": ["商业创新", 3, "Innovation & Entrepreneurship"],
  "GBUS 4998": ["毕业论文", 3, "Senior Thesis (Major Elective)"],
  "GD 1000": ["视觉传达设计中的计算机应用", 3, "Computers in Graphic Design"],
  "GD 1050": ["数字设计基础", 3, "Digital Design Foundations Major Required Course 1"],
  "GD 2005": ["工作室技能", 3, "Studio Skills Major Required Course 2"],
  "GD 2010": ["字体设计 I", 3, "Typography I Major Required Course 5"],
  "GD 3010": ["字体设计 II", 3, "Typography II Major Required Course 8"],
  "GD 3014": ["视觉传达设计 I", 3, "GD Design I Major Required Course 3"],
  "GD 3015": ["视觉传达设计 II", 3, "GD Design II Major Required Course 6"],
  "GD 3030": ["视觉传达史", 3, ""],
  "GD 3050": ["高级数字设计", 3, "Advanced Digital Design Major Required Course 10（多编号二选一）"],
  "GD 3100": ["品牌设计 I", 3, "Branding I"],
  "GD 3220": ["广告设计 I", 3, "Advertising I Major Required Course 9"],
  "GD 3224": ["界面与用户体验设计 I", 3, ""],
  "GD 3320": ["网页与交互设计 I", 3, "Web & Interactive Design I Major Required Course 7"],
  "GD 3321": ["动态设计 I", 3, "Motion I Major Required Course 4"],
  "GD 4007": ["设计专题（三维、沉浸式设计或创意编程）", 3, "3D or Immersive or Creative Coding"],
  "GD 4099": ["视觉传达作品集 I", 3, "Graphic Portfolio I（多编号二选一）"],
  "GD 4101": ["从构思到印刷", 3, "Advanced Digital Design Major Required Course 10（多编号二选一）"],
  "GD 4225": ["界面与用户体验设计 II", 3, ""],
  "GD 4300": ["视觉传达作品集 I", 3, "Graphic Portfolio I（多编号二选一）"],
  "GD 4310": ["视觉传达作品集 II", 3, "Graphic Portfolio II Major Required Course 12 Exhibition"],
  "GD 4321": ["动态设计 II", 3, ""],
  "GE 1000": ["过渡到肯恩", 1, "Transition to Kean"],
  "GE 2021": ["研究与技术", 3, "Research and Technology"],
  "GE 2023": ["研究与科技", 3, "Research and Technology"],
  "GE 2024": ["研究与技术", 3, "Research and Technology"],
  "GE 2025": ["研究与技术", 3, "Research & Technology"],
  "HIST 1062": ["世界历史", 3, "Worlds of History"],
  "ID 1350": ["环境伦理学导论", 3, "Intro to ENV Ethics2"],
  "ID 2415": ["小组沟通", null, "Critical & Creative Thinking Course:  Small Group Comm"],
  "IND 1300": ["产品设计制图与计算机辅助设计", 3, "Drafting & CAD in Industrial Design"],
  "IND 1308": ["产品设计导论", 3, "Intro to Industrial Design"],
  "IND 1310": ["产品设计史", 3, "History of Industrial Design"],
  "IND 2300": ["产品设计基础", 3, "Industrial Design Fundamentals"],
  "IND 2301": ["模型设计", 3, "Model Design"],
  "IND 2302": ["设计表现", 3, "Design Delineation"],
  "IND 2303": ["数字可视化技术", 3, "Digital Visualization Techniques"],
  "IND 2308": ["产品设计工作室 I", 3, "Industrial Design Studio I"],
  "IND 2330": ["计算机辅助设计与三维建模", 3, "CAD & 3D Modeling"],
  "IND 2350": ["生产方法", 3, "Production Methods"],
  "IND 3308": ["产品设计工作室 II", 3, "Industrial Design Studio II"],
  "IND 3330": ["高级计算机辅助设计系统", 3, "Advanced CAD Systems"],
  "IND 4308": ["产品设计工作室 III", 3, "Industrial Design Studio III"],
  "IND 4310": ["产品设计作品集", 3, "Portfolio in Industrial Design"],
  "INTD 1102": ["室内设计入门工作室", 3, "INTD Introductory Studio"],
  "INTD 1103": ["室内设计制图工作室", 3, "INTD Drafting Studio"],
  "INTD 1105": ["室内设计元素与原理工作室", 3, "INTD Elements & Principles Studio"],
  "INTD 1106": ["室内建筑基础工作室", 3, "INTD Building Fundamentals Studio"],
  "INTD 2101": ["室内设计工作室 I：住宅", 3, "INTD Studio I: Residential"],
  "INTD 2110": ["计算机辅助制图", 3, "Coputer-Aied Drafting"],
  "INTD 2111": ["数字表现 I", 1, "Digital Representaion Registar them all (each course lasts 5 weeks"],
  "INTD 2131": ["建筑照明设计", 3, "Architectural Lighting Design Lecture course（多编号二选一）"],
  "INTD 2132": ["设计与建成环境", 3, "Design + Built Environment Lecture course"],
  "INTD 2134": ["建筑构造工作室", 3, "Building Const. Studio"],
  "INTD 2201": ["室内设计概论 I", 3, "Interior Design Survey I (Lecture"],
  "INTD 2301": ["室内设计概论 II", 3, "Interior Design Survey II Lecture course"],
  "INTD 2500": ["实习准备", 1, "Internship Preparation"],
  "INTD 3100": ["室内设计工作室 I：住宅", 3, "INTD Studio I"],
  "INTD 3110": ["室内设计工作室 II：商业空间", 3, "INTD Studio II: Commercial"],
  "INTD 3111": ["室内设计工作室 III（医疗空间）", 3, "INTD Studio III: Healthcare"],
  "INTD 3131": ["建筑照明设计", 3, "Architectural Lighting Design Lecture course（多编号二选一）"],
  "INTD 3134": ["设计材料与饰面", 3, "Materials & Finishes Lecture course"],
  "INTD 3136": ["室内消防与生命安全规范", 3, "Life Safety Codes for Interiors Lecture course"],
  "INTD 3150": ["室内设计研究方法", 3, "INTD Research Methods Thesis"],
  "INTD 4110": ["室内设计工作室 IV", 3, "INTD Studio IV"],
  "INTD 4111": ["室内设计工作室 III", 3, "INTD Studio III"],
  "INTD 4113": ["室内设计工作室 V：作品集或毕业设计", 3, "INTD Studio V: Portfolio or Grad Design"],
  "INTD 4122": ["施工文件", 3, "Construction Documents"],
  "INTD 4140": ["设计商业实务", 3, "Business Practices"],
  "MATH 1016": ["统计学", 3, "Statistics"],
  "MATH 2110": ["离散结构", 3, "Discrete Structures"],
  "MATH 2400": ["商业及经济学微积分", 3, "Calculus for Business & Economics (or 2415 Calculus I; in place of Math 1044)"],
  "MATH 2415": ["微积分 I", 4, "Calculus I (in place of MATH 1044/1054)"],
  "MATH 2416": ["微积分 II", 4, "Calculus II (or other 3000/4000 level free electives) II ( )"],
  "MATH 2526": ["应用统计学", 3, "Applied Statistics I"],
  "MATH 2995": ["矩阵与线性代数", 3, "Matrix & Linear Algebra"],
  "MATH 3415": ["微积分 III", 4, "Calculus III"],
  "MATH 3544": ["概率与统计", 3, "Prob. and Stats"],
  "MATH 3700": ["大数据计算", 3, "Big Data Computing"],
  "MATH 3710": ["数据分析基础", 3, "Found of Data Analytics"],
  "MATH 3802": ["数学独立研究", 2, "Independent Study in Math"],
  "MATH 4710": ["数据可视化", 3, "Data Visualization"],
  "MATH 4720": ["统计数据挖掘", 3, "Stat Data Mining"],
  "MATH 4890": ["高年级数学研讨", 3, "Senior Seminar"],
  "MGS 2030": ["管理学原理", 3, "Principles of Management"],
  "MGS 2150": ["商业统计及应用", 4, "Business Statistics"],
  "MGS 3001": ["商业编程", 3, "Python Programming for Business (or other 3000/4000 free electives) Python ( )"],
  "MGS 3013": ["创业学", 3, "Entrepreneurship"],
  "MGS 3025": ["国际经济与贸易", 3, "International Business & Trade"],
  "MGS 3030": ["人力资源管理", 3, "HR Management*"],
  "MGS 3032": ["组织行为学", 3, "Organizational Behavior"],
  "MGS 3035": ["国际管理", 3, "International Management"],
  "MGS 3040": ["管理信息系统", 3, "Management Info Systems"],
  "MGS 3041": ["高阶管理信息系统", 3, "Advanced MIS"],
  "MGS 3050": ["谈判策略", 3, "Negotiation Strategies*"],
  "MGS 3100": ["运营管理", 3, "(old MGS4010) Operations Management"],
  "MGS 3101": ["商业分析基础", 3, "Foundations of Business Analytics, or MGS 3701 Data Mining in Business (or MATH 4720 Statistical Data Mining) ， （ ）"],
  "MGS 3150": ["供应链管理基础", 3, "(old MGS4120) Intro to Supply Chain Management"],
  "MGS 3360": ["社会创业", 3, "Social Entrepreneurship"],
  "MGS 3501": ["商业数据库管理", 3, "Database Management in Business (or other Major elective*) （ *）"],
  "MGS 3520": ["商业道德与公司责任", 3, "Bus Ethics & Corp Responsibility"],
  "MGS 3701": ["商业数据挖掘", 3, "/MKT 3950 Data Mining in Business"],
  "MGS 4701": ["商业分析综合应用", 3, "Integrative Applications of Business Analytics"],
  "MGS 4998": ["毕业论文", 3, "Senior Thesis (Major Elective)"],
  "MGS 4999": ["综合商务战略", 3, "Integrative Business Strategy"],
  "MKT 2500": ["营销学原理", 3, "Principles of Marketing"],
  "MKT 3490": ["网络营销", 3, "Internet Marketing"],
  "MKT 3510": ["消费者行为学", 3, "Consumer Behavior"],
  "MKT 3550": ["市场研究", 3, "Marketing Research"],
  "MKT 3650": ["营销渠道", 3, "Marketing Channels (blanket approved GBUS Elective)"],
  "MKT 3720": ["物流与运输", 3, "Logistics and Transportation*"],
  "MKT 4220": ["国际市场营销", 3, "International Marketing"],
  "MKT 4300": ["新产品开发", 3, "New Product Development"],
  "MKT 4500": ["营销战略研讨", 3, "Seminar in Marketing Strategy"],
  "MKT 4998": ["毕业论文", 3, "Senior Thesis (Major Elective)"],
  "PHY 2091": ["普通物理学 I", 4, "General Physics I"],
  "PHYS 2091": ["普通物理学 I", 4, "General Physics I"],
  "PHYS 2092": ["普通物理学 II", 4, "General Physics II"],
  "PHYS 2095": ["物理学 I", 4, "Physics I"],
  "PHYS 2196": ["物理学 II", 4, "Physics II"],
  "PHYS 2197": ["物理学 III", 4, "Physics III"],
  "PSY 1000": ["心理学通识", 3, "General Psychology"],
  "PSY 2000": ["专业心理学", 3, "Professional Psychology"],
  "PSY 3200": ["心理统计学", 3, "Psychological Statistics"],
  "PSY 4200": ["测试与评估", 3, "Tests and Measurements"],
  "PSY 4230": ["实验心理学", 4, "Experimental Psychology"],
  "PSY 4940": ["当代心理问题", 3, "Seminar: Issues in Contemporary Psychology"],
  "SUST 1000": ["可持续性科学导论", 3, "Intro to Sust Sci"],
  "SUST 4300": ["独立实践", 3, "Independent Practicum"],
  "TECH 2920": ["计算机系统", 3, "Computer Systems"]
}

// The original grade stays on the record. Each later attempt owns only its grade fields.
const Retakes = (() => {
  const terms = [0,1,2,3].flatMap(y => ['秋季','冬季','春季','夏季'].map(s => y + '-' + s))
  const history = record => record?.retakes || []
  const latest = record => history(record).at(-1)
  const graded = attempt => Boolean(attempt?.grade?.trim())
  function view(record, term) {
    const attempts = history(record)
    const attempt = term ? attempts.find(item => item.term === term) : attempts.findLast(graded)
    if (!attempt) return record
    return { ...record, grade:attempt.grade, credit:attempt.credit, score:attempt.score,
      letterGrade:attempt.letterGrade, gradeMode:attempt.gradeMode, retakeTerm:attempt.term, status: graded(attempt) ? 2 : 1 }
  }
  function eligible(record, rules, match) {
    const raw = String(record.letterGrade || record.grade || '').trim().toUpperCase()
    if (record.status !== 2 || !raw) return false
    if (/^(C[+-]?|D[+-]?|F)$/.test(raw)) return true
    if (!/^\d+(?:\.\d+)?$/.test(raw)) return false
    const point = match(rules, raw)?.point
    return point != null && point <= (match(rules, 'C+')?.point ?? 2.3)
  }
  function options(data, id, from, system = 'US') {
    if (system === 'China') {
      const last = latest(data.China.records[id])
      if (last && (!graded(last) || last.term !== from)) return []
      return terms.slice(last ? terms.indexOf(last.term) + 1 : 0)
    }
    const registered = terms.filter(t => data.registrations?.[t]?.includes(id))
    if (!from || registered.at(-1) !== from) return []
    return terms.slice(terms.indexOf(from) + 1)
  }
  function schedule(data, id, from, target, system = 'US') {
    const record = data[system].records[id]
    if (!record || !graded(view(record, from)) || !options(data,id,from,system).includes(target)) {
      throw new Error('请重新选择重修学期')
    }
    record.retakes ||= []
    record.retakes.push({term:target, grade:'', credit:0})
    if (system === 'China') return
    data.registrations[target] ||= []
    data.registrations[target].push(id)
  }
  function save(data, id, term, draft, system = 'US') {
    const original = data[system].records[id]
    const entry = history(original).find(item => item.term === term)
    if (!entry) {
      data[system].records[id] = draft
      return
    }
    const {grade,score,letterGrade,gradeMode,credit} = draft
    Object.assign(entry,{grade,score,letterGrade,gradeMode,credit})
  }
  return {terms, history, latest, graded, view, eligible, options, schedule, save}
})()

const Core = (() => {
  const plan = (() => {
    const module = { exports: {} }
    const years = ['大一', '大二', '大三', '大四']
const terms = [
  [
    ['CPS 1032', '计算机应用', 3],
    ['ENG 1300', '非母语学生英文作文 I', 6],
    ['ESL 0303', '学术口语演讲 I', 3],
    ['ESL 0305', '学术书面用语 I', 3],
    ['GE 1000', '过渡到肯恩', 1]
  ],
  [
    ['MATH 2400', '商业及经济学微积分', 3],
    ['ENG 1430', '非母语学生英文作文 II', 6],
    ['ESL 0403', '学术口语演讲 II', 3],
    ['ESL 0405', '学术书面用语 II', 3],
    ['ECON 1021', '经济学原理 II', 3]
  ],
  [
    ['ACCT 2200', '会计学原理 I', 3],
    ['MGS 2150', '商业统计及应用', 4],
    ['GE 2021', '研究与技术', 3],
    ['COMM 1402', '口语交流', 3],
    ['ECON 1020', '经济学原理 I', 3],
    ['GE Humanities Elective', '通识人文选修', 3, '通识选修', 'humanities']
  ],
  [
    ['ACCT 2210', '会计学原理 II', 3],
    ['FIN 3310', '基础金融 I', 3],
    ['MGS 2030', '管理学原理', 3],
    ['MGS 3520', '商业道德与公司责任', 3],
    ['ECON 3020', '中级宏观经济学', 3],
    ['ENG 2403', '世界文学', 3]
  ],
  [
    ['FIN 3311', '基础金融 II', 3],
    ['FIN 3380', '金融衍生品', 3],
    ['ECON 3021', '中级微观经济学', 3],
    ['HIST 1062', '世界历史', 3],
    ['GE Laboratory Science', '通识实验科学选修', 4, '通识选修', 'lab-science'],
    ['GE Social Science Elective', '通识社会科学选修', 3, '通识选修', 'social-science']
  ],
  [
    ['FIN 4300', '投资与投资组合管理', 3],
    ['FIN 3320', '财务报表分析', 3],
    ['MKT 2500', '营销学原理', 3],
    ['ECON 3200', '经济学计量方法', 3],
    ['COMM 3590', '商业与职业沟通', 3],
    ['ENG 3090', '商务与专业写作', 3]
  ],
  [
    ['FIN 3350', '国际商务金融', 3],
    ['MGS 3040', '管理信息系统', 3],
    ['FIN 4998', '毕业论文', 3],
    ['MGS 3100', '运营管理', 3]
  ],
  [
    ['BLAW 2051', '国际商法 I', 3],
    ['FIN 4310', '金融机构与市场', 3],
    ['MGS 4999', '综合商务战略', 3],
    ['Free Electives', '自由选修（3000/4000级）', 3, '自由选修']
  ]
]

const chinaGroups = [
  ['国情课', [
    ['critical', '辨与思', 3],
    ['society', '我与社会', 3],
    ['history', '古与今', 3],
    ['culture', '文化传承与国际化', 3],
    ['thought', '习近平新时代中国特色社会主义思想概论', 3],
    ['policy', '形势与政策', 2],
    ['security', '国家安全教育', 1]
  ]],
  ['体育课', [
    ['pe1', '体育：太极拳', 1],
    ['pe2', '体育 · 第2门', 1],
    ['pe3', '体育 · 第3门', 1],
    ['pe4', '体育 · 第4门', 1]
  ]],
  ['艺术课', [
    ['art1', '艺术：音乐鉴赏', 1],
    ['art2', '艺术 · 第2门', 1]
  ]]
]

const semesters = terms.map((rows, index) => ({
  index,
  year: years[Math.floor(index / 2)],
  season: index % 2 ? '春季学期' : '秋季学期',
  credits: rows.reduce((total, row) => total + row[2], 0)
}))
const US = [].concat(...terms.map((rows, index) => rows.map(([code, name, credits, category, geGroup]) => ({
  id: code, code, name, credits, category: category || '', system: 'US',
  plannedElective: category === '通识选修' || category === '自由选修',
  geGroup,
  countsGpa: code !== 'ENG 1300',
  term: index, year: semesters[index].year, semester: semesters[index].season
}))))
const China = [].concat(...chinaGroups.map(([category, rows]) => rows.map(([id, name, credits]) => ({
  id, code: '', name, credits, category, system: 'China', term: null, year: null, semester: null
}))))

module.exports = { US, China, years, semesters, categories: chinaGroups.map(group => group[0]) }
    return module.exports
  })()
  const transcript = {"US":{"records":{"ENG 1300":{"status":1,"grade":"","requirement":"P","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"ESL 0303":{"status":1,"grade":"","requirement":"P","notes":"","credit":2,"confirmed":true,"visits":0,"minutes":0},"ESL 0305":{"status":1,"grade":"","requirement":"P","notes":"","credit":2,"confirmed":true,"visits":0,"minutes":0},"ENG 1430":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"ESL 0403":{"status":0,"grade":"","requirement":"P","notes":"","credit":2,"confirmed":true,"visits":0,"minutes":0},"ESL 0405":{"status":0,"grade":"","requirement":"P","notes":"","credit":2,"confirmed":true,"visits":0,"minutes":0},"GE 1000":{"status":1,"grade":"","requirement":"≥D","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"GE 2021":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"GE Humanities Elective":{"status":0,"grade":"","requirement":"≥D","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"ENG 2403":{"status":0,"grade":"","requirement":"≥D","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"HIST 1062":{"status":0,"grade":"","requirement":"≥D","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"GE Laboratory Science":{"status":0,"grade":"","requirement":"≥D","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"GE Social Science Elective":{"status":0,"grade":"","requirement":"≥D","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"COMM 1402":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"COMM 3590":{"status":0,"grade":"","requirement":"≥D","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"ENG 3090":{"status":0,"grade":"","requirement":"≥D","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"MATH 2400":{"status":1,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"CPS 1032":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"MGS 2150":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"ECON 3200":{"status":0,"grade":"","requirement":"≥D","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"ECON 1020":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"ECON 1021":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"ECON 3020":{"status":0,"grade":"","requirement":"≥D","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"ECON 3021":{"status":0,"grade":"","requirement":"≥D","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"ACCT 2200":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"ACCT 2210":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"MGS 2030":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"MGS 3520":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"MKT 2500":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"MGS 3040":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"MGS 3100":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"BLAW 2051":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"MGS 4999":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"FIN 3310":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"FIN 3311":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"FIN 3380":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"FIN 3320":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"FIN 4300":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"FIN 3350":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"FIN 4998":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"FIN 4310":{"status":0,"grade":"","requirement":"≥C","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"Free Electives":{"status":0,"grade":"","requirement":"≥D","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0}},"metadata":{"ENG 1300":{"category":"英语与学术写作","code":"ENG 1300","countsCredits":true},"ESL 0303":{"category":"英语与学术写作","code":"ESL 0303","countsCredits":false},"ESL 0305":{"category":"英语与学术写作","code":"ESL 0305","countsCredits":false},"ENG 1430":{"category":"英语与学术写作","code":"ENG 1430","countsCredits":true},"ESL 0403":{"category":"英语与学术写作","code":"ESL 0403","countsCredits":false},"ESL 0405":{"category":"英语与学术写作","code":"ESL 0405","countsCredits":false},"GE 1000":{"category":"通识课","code":"GE 1000","countsCredits":true},"GE 2021":{"category":"通识课","code":"GE 2021","countsCredits":true},"GE Humanities Elective":{"category":"通识课","code":"GE Humanities Elective","countsCredits":true},"ENG 2403":{"category":"通识课","code":"ENG 2403","countsCredits":true},"HIST 1062":{"category":"通识课","code":"HIST 1062","countsCredits":true},"GE Laboratory Science":{"category":"通识课","code":"GE Laboratory Science","countsCredits":true},"GE Social Science Elective":{"category":"通识课","code":"GE Social Science Elective","countsCredits":true},"COMM 1402":{"category":"沟通与写作","code":"COMM 1402","countsCredits":true},"COMM 3590":{"category":"沟通与写作","code":"COMM 3590","countsCredits":true},"ENG 3090":{"category":"沟通与写作","code":"ENG 3090","countsCredits":true},"MATH 2400":{"category":"数学、统计与计算机","code":"MATH 2400","countsCredits":true},"CPS 1032":{"category":"数学、统计与计算机","code":"CPS 1032","countsCredits":true},"MGS 2150":{"category":"数学、统计与计算机","code":"MGS 2150","countsCredits":true},"ECON 3200":{"category":"数学、统计与计算机","code":"ECON 3200","countsCredits":true},"ECON 1020":{"category":"经济学","code":"ECON 1020","countsCredits":true},"ECON 1021":{"category":"经济学","code":"ECON 1021","countsCredits":true},"ECON 3020":{"category":"经济学","code":"ECON 3020","countsCredits":true},"ECON 3021":{"category":"经济学","code":"ECON 3021","countsCredits":true},"ACCT 2200":{"category":"会计与商科核心","code":"ACCT 2200","countsCredits":true},"ACCT 2210":{"category":"会计与商科核心","code":"ACCT 2210","countsCredits":true},"MGS 2030":{"category":"会计与商科核心","code":"MGS 2030","countsCredits":true},"MGS 3520":{"category":"会计与商科核心","code":"MGS 3520","countsCredits":true},"MKT 2500":{"category":"会计与商科核心","code":"MKT 2500","countsCredits":true},"MGS 3040":{"category":"会计与商科核心","code":"MGS 3040","countsCredits":true},"MGS 3100":{"category":"会计与商科核心","code":"MGS 3100","countsCredits":true},"BLAW 2051":{"category":"会计与商科核心","code":"BLAW 2051","countsCredits":true},"MGS 4999":{"category":"会计与商科核心","code":"MGS 4999","countsCredits":true},"FIN 3310":{"category":"金融专业课","code":"FIN 3310","countsCredits":true},"FIN 3311":{"category":"金融专业课","code":"FIN 3311","countsCredits":true},"FIN 3380":{"category":"金融专业课","code":"FIN 3380","countsCredits":true},"FIN 3320":{"category":"金融专业课","code":"FIN 3320","countsCredits":true},"FIN 4300":{"category":"金融专业课","code":"FIN 4300","countsCredits":true},"FIN 3350":{"category":"金融专业课","code":"FIN 3350","countsCredits":true},"FIN 4998":{"category":"金融专业课","code":"FIN 4998","countsCredits":true},"FIN 4310":{"category":"金融专业课","code":"FIN 4310","countsCredits":true},"Free Electives":{"category":"自由选修","code":"Free Electives","countsCredits":true}}},"China":{"records":{"critical":{"status":0,"grade":"","requirement":"","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"society":{"status":1,"grade":"","requirement":"","notes":"CNCC 2402 · 周三 17:30","credit":0,"confirmed":true,"visits":0,"minutes":0},"history":{"status":1,"grade":"","requirement":"","notes":"CNCC 2403 · 周二 17:30","credit":0,"confirmed":true,"visits":0,"minutes":0},"culture":{"status":0,"grade":"","requirement":"","notes":"","credit":0,"confirmed":true,"visits":0,"minutes":0},"thought":{"status":1,"grade":"","requirement":"","notes":"CNCC 2405 · 周一 14:30","credit":0,"confirmed":true,"visits":0,"minutes":0},"policy":{"status":0,"grade":"","requirement":"毕业前不少于12次且累计不少于1350分钟","notes":"自行报名，无统一时间","credit":0,"confirmed":true,"visits":0,"minutes":0},"security":{"status":1,"grade":"","requirement":"","notes":"线上课程","credit":0,"confirmed":true,"visits":0,"minutes":0},"pe1":{"status":1,"grade":"","requirement":"","notes":"PE 2005 · 周五 14:30 · 陈聪","credit":0,"confirmed":true,"visits":0,"minutes":0},"pe2":{"status":0,"grade":"","requirement":"","notes":"课程待选，每门 1 学分","credit":0,"confirmed":true,"visits":0,"minutes":0},"pe3":{"status":0,"grade":"","requirement":"","notes":"课程待选，每门 1 学分","credit":0,"confirmed":true,"visits":0,"minutes":0},"pe4":{"status":0,"grade":"","requirement":"","notes":"课程待选，每门 1 学分","credit":0,"confirmed":true,"visits":0,"minutes":0},"art1":{"status":1,"grade":"","requirement":"","notes":"AE 2005 · 周四 08:30 · 徐小妹","credit":0,"confirmed":true,"visits":0,"minutes":0},"art2":{"status":0,"grade":"","requirement":"","notes":"课程待选，1 学分","credit":0,"confirmed":true,"visits":0,"minutes":0}},"metadata":{"critical":{"category":"国情课","code":"CNCC 2501","countsCredits":true},"society":{"category":"国情课","code":"CNCC 2502","countsCredits":true},"history":{"category":"国情课","code":"CNCC 2503","countsCredits":true},"culture":{"category":"国情课","code":"CNCC 2504","countsCredits":true},"thought":{"category":"国情课","code":"CNCC 2505","countsCredits":true},"policy":{"category":"国情课","code":"CNCC 2506","countsCredits":true},"security":{"category":"国情课","code":"CNCC 2507","countsCredits":true},"pe1":{"category":"体育课","code":"PE 2005","countsCredits":true},"pe2":{"category":"体育课","code":"","countsCredits":true},"pe3":{"category":"体育课","code":"","countsCredits":true},"pe4":{"category":"体育课","code":"","countsCredits":true},"art1":{"category":"艺术课","code":"AE 2005","countsCredits":true},"art2":{"category":"艺术课","code":"","countsCredits":true}}}}
  for (const system of ['US', 'China']) {
    plan[system].forEach(course => Object.assign(course, transcript[system].metadata[course.id], { automaticCredit: true }))
  }
  const programs = new Map([['finance', {
    US: plan.US, semesters: plan.semesters
  }]])
  const getMajor = id => Object.hasOwn(GPAwayMajors, id) ? GPAwayMajors[id] : GPAwayMajors.finance
  let activeMajor = 'finance'

  function getProgram(majorId) {
    if (programs.has(majorId)) return programs.get(majorId)
    const major = getMajor(majorId)
    const used = new Set()
    const semesters = Object.keys(major.terms).map(index => ({
      index, year: plan.years[Number(index[0])], season: index.endsWith('预备') ? '入学前课程' : index.slice(2) + '学期'
    }))
    const formerEconomicsIds = new Map()
    const US = semesters.flatMap(term => major.terms[term.index].map(([code, name, credits, group, requirement, formerEconomics], index) => {
      const alternatives = code.includes(' / ') ? code.split(' / ') : undefined
      const fixedCode = /^[A-Z]+ \d{4}[A-Z]?$/.test(code)
      const slotId = 'major:' + term.index + ':' + index
      const id = fixedCode && !used.has(code) ? code : slotId
      used.add(id)
      const languageSupport = /^ESL /.test(code)
      const course = {
        id, code: alternatives ? '' : code, alternatives, name, credits, system: 'US',
        category: group || '', geGroup: group && group !== 'elective' ? group : undefined,
        plannedElective: Boolean(group), requirement: requirement || '',
        countsCredits: !languageSupport, countsGpa: !languageSupport, automaticCredit: true,
        term: term.index, year: term.year, semester: term.season
      }
      if (formerEconomics) formerEconomicsIds.set(slotId, course)
      return course
    }))
    const program = { US, semesters, formerEconomicsIds }
    programs.set(majorId, program)
    return program
  }

  function useMajor(majorId) {
    activeMajor = Object.hasOwn(GPAwayMajors, majorId) ? majorId : 'finance'
    Object.assign(plan, getProgram(activeMajor))
  }

  // Subject, minimum number, optional exclusive upper bound.
  const minorRules = {
    Accounting: ['ACCT', 3000, 5000], 'Computer Science': ['CPS', 3000],
    Economics: ['ECON', 3000, 5000], Management: ['MGS', 3000, 5000],
    Mathematics: ['MATH', 2000], Finance: ['FIN', 1000],
    Marketing: ['MKT', 3000, 5000], Communication: ['COMM', 3000, 5000],
    History: ['HIST', 3000, 5000], 'Art History': ['AH', 3000, 5000],
    English: ['ENG', 1000], 'Political Science': ['PS', 1000, 5000],
    'Sustainability Science': ['ID ENV ES SUST', 3000],
    Chemistry: ['CHEM', 3000, 5000], Biology: ['BIO', 1000]
  }
  const catalogById = new Map(minorCatalog.map(({code, title, credits}) =>
    [code, {id: code, code, name: title, credits: credits ?? undefined, system: 'US', category: ''}]))
  plan.minorCourses = new Map()
  for (const minor of minorPlans) {
    for (const [groupIndex, group] of minor.groups.entries()) {
      if (group.slots) {
        const [subjects, min, max = Infinity] = minorRules[minor.source]
        const required = new Set(minor.groups.flatMap(g => (g.courses || []).map(([id]) => id)))
        group.choices = minorCatalog.filter(({ code, subject, credits, campus }) => {
          if (campus === '美肯') return false
          const number = Number(code.match(/\d+/)?.[0])
          return subjects.split(' ').includes(subject) && number >= min && number < max &&
            !required.has(code) && (!group.slotCredits || credits === group.slotCredits || group.maxSlots) &&
            (minor.source !== 'Sustainability Science' || credits >= 3)
        })
      }
      group.slotIds = Array.from({ length: group.maxSlots || group.slots || 0 }, (_, index) => {
        const id = 'minor-elective:' + minor.source + ':' + groupIndex + ':' + index
        plan.minorCourses.set(id, {
          id, name: '待选择', code: '', credits: group.slotCredits, system: 'US',
          minorElective: true, choices: group.choices, requirement: group.note, fixedCredits: group.fixedSlotCredits === true
        })
        return id
      })
      if (group.reference) continue
      for (const [code, name, credits] of group.courses || []) {
        plan.minorCourses.set(code, { id: code, code, name: name || code, credits, system: 'US', category: '' })
      }
    }
  }
  for (const minor of keanMinors) {
    for (const group of minor.groups) {
      for (const [code, name, credits] of group.rows) {
        if (!isKeanCourse(code) || plan.minorCourses.has(code)) continue
        plan.minorCourses.set(code, { id: code, code, name, credits: Number.isFinite(credits) ? credits : undefined, system: 'US', category: '' })
      }
    }
  }
  function electiveComponent(id, majorId = activeMajor) {
    const [slotId, code] = id.split('::')
    if (!code) return
    const slot = getProgram(majorId).US.find(course => course.id === slotId)
    const part = GPAwayGE.find(code)
    if (!part?.pair || slot?.geGroup !== part.group || id !== slotId + '::' + code) return
    return { ...slot, id, slotId, name: part.title, code, credits: part.credits, fixedCredits: true }
  }

  function findCourse(system, id, majorId = activeMajor) {
    if (system === 'China') return plan.China.find(course => course.id === id)
    const retained = /^retained:([^:]+):(.+)$/.exec(id)
    if (retained) {
      const [, originalMajor, originalId] = retained
      if (!Object.hasOwn(GPAwayMajors, originalMajor) || originalId.startsWith('retained:')) return
      const original = findCourse('US', originalId, originalMajor)
      return original && { ...original, id }
    }
    const { US, formerEconomicsIds } = getProgram(majorId)
    const former = formerEconomicsIds?.get(id)
    return US.find(course => course.id === id) ||
      (former && { ...former, id }) || electiveComponent(id, majorId) || plan.minorCourses.get(id) || catalogById.get(id)
  }

  function migrateEconomics(data, majorId) {
    const former = getProgram(majorId).formerEconomicsIds
    const records = data.US?.records
    if (!former?.size || !records || typeof records !== 'object' || Array.isArray(records)) return false
    const registrations = Object.values(data.registrations || {}).filter(Array.isArray)
    const registered = new Set(registrations.flat())
    const active = [...former].filter(([id]) => Object.hasOwn(records, id) || registered.has(id))
    const newIds = new Map()
    const canonicalCodes = new Set([...former.values()].map(course => course.code))
    const occupied = new Set([...Object.keys(records), ...registered].filter(id => canonicalCodes.has(id)))
    const requested = id => {
      const value = records[id]?.courseCode
      if (typeof value !== 'string') return ''
      return value.trim().toUpperCase().replace(/^ECO(N)?[\s*-]*(102[01])$/, 'ECON $2')
    }
    // Prefer an explicitly recorded course code over the old interchangeable slot.
    for (const [id] of active) {
      const code = requested(id)
      if (!canonicalCodes.has(code) || occupied.has(code)) continue
      newIds.set(id, code)
      occupied.add(code)
    }
    for (const [id, course] of active) {
      if (newIds.has(id) || canonicalCodes.has(requested(id))) continue
      const next = [course.code, ...canonicalCodes].find(code => !occupied.has(code))
      if (!next) continue
      newIds.set(id, next)
      occupied.add(next)
    }
    for (const [before, after] of newIds) {
      if (Object.hasOwn(records, before)) {
        records[after] = records[before]
        delete records[before]
      }
    }
    for (const ids of registrations) {
      ids.forEach((id, index) => { if (newIds.has(id)) ids[index] = newIds.get(id) })
    }
    return newIds.size > 0
  }

  function electiveMembers(state, slotId) {
    const ids = new Set(Object.values(state.registrations || {}).flat())
    return [...ids].flatMap(id => {
      const code = id === slotId ? state.US.records[id]?.courseCode :
        id.startsWith(slotId + '::') ? electiveComponent(id)?.code : undefined
      const course = code && GPAwayGE.find(code)
      return course?.pair ? [{ id, course }] : []
    })
  }

  const rules = (() => {
    const module = { exports: {} }
    function normalize(value) {
  return value.trim().toUpperCase().replace(/[−–－]/g, '-')
}

function parseRules(source) {
  const rules = []
  source.split(/\r?\n/).forEach((line, index) => {
    if (!line.trim()) return
    const fail = message => { throw new Error('第 ' + (index + 1) + ' 行：' + message) }
    const parts = line.split('|').map(part => part.trim())
    if (parts.length !== 3) fail('请使用「成绩 | 绩点 | 学分」格式')
    const [raw, point, credit] = parts
    const key = normalize(raw)
    if (!key || key.length > 32) fail('请填写 1–32 字符的成绩')
    if (credit !== '是' && credit !== '否') fail('学分列只能填「是」或「否」')
    if (point !== '-' && (!/^\d+(?:\.\d+)?$/.test(point) || !Number.isFinite(Number(point)))) {
      fail('绩点请填写非负数字，或填 - 排除该成绩')
    }
    const match = /^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/.exec(key)
    const lessThan = /^<(\d+(?:\.\d+)?)$/.exec(key)
    const range = match ? [Number(match[1]), Number(match[2])] : null
    const upperExclusive = lessThan ? Number(lessThan[1]) : null
    if (upperExclusive !== null && (upperExclusive <= 0 || upperExclusive > 100)) fail('分数上限必须在 0–100 内')
    if (range && (range[0] > range[1] || range[1] > 100)) fail('区间应从低到高，且在 0–100 内')
    if (rules.some(rule => rule.key === key || (range && rule.range &&
        range[0] <= rule.range[1] && range[1] >= rule.range[0]))) {
      fail('成绩重复或区间重叠')
    }
    if (rules.some(rule =>
      (upperExclusive !== null && (rule.upperExclusive !== null || (rule.range && rule.range[0] < upperExclusive))) ||
      (range && rule.upperExclusive !== null && range[0] < rule.upperExclusive)
    )) fail('分数区间重叠')
    rules.push({ key, range, upperExclusive, point: point === '-' ? null : Number(point), earnsCredit: credit === '是' })
  })
  return rules
}

function matchGrade(rules, grade) {
  const key = normalize(grade)
  const exact = rules.find(rule => !rule.range && rule.key === key)
  if (exact) return exact
  if (!/^\d+(?:\.\d+)?$/.test(key)) return null
  const score = Number(key)
  return rules.find(rule =>
    (rule.range && score >= rule.range[0] && score <= rule.range[1]) ||
    (rule.upperExclusive !== null && score >= 0 && score < rule.upperExclusive)
  ) || null
}

module.exports = { parseRules, matchGrade }
    return module.exports
  })()
  const policy = (() => {
    const module = { exports: {} }
    // 根据用户提供的两张成绩对照表录入，两个体系分别保存。
const letterPoints = [
  ['A', 4], ['A-', 3.7], ['B+', 3.3], ['B', 3],
  ['B-', 2.7], ['C+', 2.3], ['C', 2], ['D', 1], ['F', 0]
]
const scoreRanges = [
  ['93-100', 4], ['90-92.9', 3.7], ['87-89.9', 3.3],
  ['83-86.9', 3], ['80-82.9', 2.7], ['77-79.9', 2.3],
  ['70-76.9', 2], ['60-69.9', 1], ['<60', 0]
]
const format = ([grade, points]) => grade + ' | ' + points + ' | ' + (points > 0 ? '是' : '否')
const specialGrades = ['P | - | 是', 'W | - | 否']
const referenceRules = {
  US: letterPoints.concat(scoreRanges).map(format).concat(specialGrades).join('\n'),
  China: letterPoints.map(format).concat(specialGrades).join('\n')
}

function importProgress(data, snapshot) {
  for (const system of ['US', 'China']) {
    data[system].records = JSON.parse(JSON.stringify(snapshot[system].records))
  }
  return data
}

function initialState(snapshot) {
  return importProgress({
    version: 1,
    currentTerm: null,
    US: { records: {}, rules: referenceRules.US },
    China: { records: {}, rules: referenceRules.China }
  }, snapshot)
}

module.exports = { referenceRules, initialState, importProgress }
    return module.exports
  })()
  const initializationVersion = 'desktop-2026-11-10-reset-1'
  const progressImportVersion = 'pdf-progress-2026-11-10-1'
  const blankAccountState = () => ({
    version: 1,
    currentTerm: null,
    registrations: {},
    US: { records: {}, rules: policy.referenceRules.US },
    China: { records: {}, rules: policy.referenceRules.China }
  })
  const activeAccount = () => window.__gpawayActiveAccount || null
  const isSilasAccount = () => false
  const scopedStorageKey = key => {
    const acct = activeAccount()
    return acct ? key + ':' + acct.keyId : key + ':guest'
  }
  const syncChinaPlanForAccount = () => {
    const silas = isSilasAccount()
    const pe1 = plan.China.find(c => c.id === 'pe1')
    const art1 = plan.China.find(c => c.id === 'art1')
    if (pe1) {
      pe1.name = silas ? '体育：太极拳' : '体育 · 第1门'
      pe1.code = silas ? 'PE 2005' : ''
    }
    if (art1) {
      art1.name = silas ? '艺术：音乐鉴赏' : '艺术 · 第1门'
      art1.code = silas ? 'AE 2005' : ''
    }
  }

  const storage = {
    readFailed: false,
    repairSaveFailed: false,
    getStorageSync(key) {
      syncChinaPlanForAccount()
      const targetKey = scopedStorageKey(key)
      this.readFailed = false
      this.repairSaveFailed = false
      try {
        if (!isSilasAccount()) {
          const source = localStorage.getItem(targetKey)
          if (source === null) return blankAccountState()
          const decoded = store.decode(source, repaired => {
            try { localStorage.setItem(targetKey, JSON.stringify(repaired)) }
            catch { this.repairSaveFailed = true }
          })
          if (!decoded.registrations) decoded.registrations = {}
          return decoded
        }
        const source = localStorage.getItem(targetKey)
        const stored = source === null ? null : JSON.parse(source)
        if (!stored || stored.initializationVersion !== initializationVersion) {
          const clean = policy.initialState(transcript)
          this.setStorageSync(key, clean)
          return clean
        }
        const data = store.decode(source)
        if (stored.progressImportVersion !== progressImportVersion) {
          policy.importProgress(data, transcript)
          this.setStorageSync(key, data)
        }
        return data
      } catch {
        this.readFailed = true
        this.corruptKey = null
        try {
          const source = localStorage.getItem(targetKey)
          if (source !== null) {
            const backup = targetKey + '.corrupt.' + Date.now()
            localStorage.setItem(backup,source)
            this.corruptKey = backup
          }
        } catch { /* leave the original untouched */ }
        return isSilasAccount() ? policy.initialState(transcript) : blankAccountState()
      }
    },
    recover(next) {
      const backup = this.corruptKey
      const target = backup?.split('.corrupt.')[0]
      if (!target || !target.endsWith(':' + (activeAccount()?.keyId || 'guest')) ||
          !localStorage.getItem(backup) || localStorage.getItem(backup) !== localStorage.getItem(target)) {
        throw Error('原始数据已变更或无法备份，请刷新后重试')
      }
      localStorage.setItem(target,JSON.stringify(next))
      this.readFailed = false
    },
    setStorageSync(key, data, expectedMajorChange) {
      if (this.readFailed) throw Error('本地数据损坏，请从设置恢复备份')
      const targetKey = scopedStorageKey(key)
      if (expectedMajorChange !== undefined) {
        const stored = JSON.parse(localStorage.getItem(targetKey) || 'null')
        if ((stored?.majorChange || '') !== expectedMajorChange) {
          const error = new Error('专业已在另一个页面更换，请刷新后继续。')
          error.name = 'MajorChangedError'
          throw error
        }
      }
      localStorage.setItem(targetKey, JSON.stringify({ ...data, initializationVersion, progressImportVersion }))
    }
  }
  const store = ((require, wx) => {
    const module = { exports: {} }
const { parseRules } = require('./rules')
const KEY = 'gpaway.v1'
const statuses = ['未修', '在修', '已完成']
const creditOptions = ['按成绩规则或修读状态', '计入学分', '不计入学分']

function emptyRecord() {
  return { status: 0, grade: '', requirement: '', notes: '', credit: 0, confirmed: false, visits: 0, minutes: 0 }
}

function defaults() {
  return { version: 1, currentTerm: null, US: { records: {}, rules: '' }, China: { records: {}, rules: '' } }
}

function load() {
  return wx.getStorageSync(KEY) || defaults()
}

function save(data, expectedMajorChange) {
  wx.setStorageSync(KEY, data, expectedMajorChange)
}

function getRecord(data, system, id) {
  return Object.assign(emptyRecord(), data[system].records[id])
}

function canEditCourseIdentity(course) {
  return course.minorElective === true ||
    (isPlannedElective(course) && !course.alternatives?.length) ||
    (course.system === 'China' && ['体育课', '艺术课'].includes(course.category))
}

function isPlannedElective(course) {
  return course.plannedElective === true
}

function recordValid(record) {
  return record && [0, 1, 2].includes(record.status) && [0, 1, 2].includes(record.credit) &&
    typeof record.confirmed === 'boolean' && Number.isSafeInteger(record.visits) && record.visits >= 0 &&
    Number.isSafeInteger(record.minutes) && record.minutes >= 0 &&
    ['grade', 'requirement', 'notes'].every(key => typeof record[key] === 'string') &&
    record.grade.length <= 32 && record.requirement.length <= 120 && record.notes.length <= 300
}

function gradeFields(record) {
  const fields = { grade: record.grade, credit: record.credit }
  if (typeof record.score === 'string' && /^\d+(?:\.\d+)?$/.test(record.score) && Number(record.score) <= 100) {
    fields.score = record.score
  }
  if (typeof record.letterGrade === 'string') fields.letterGrade = record.letterGrade.slice(0, 32)
  if (record.gradeMode === 'score') fields.gradeMode = 'score'
  return fields
}

function clearCourseGrade(record) {
  record.status = 0
  record.grade = ''
  record.credit = 0
  delete record.score
  delete record.letterGrade
  delete record.gradeMode
  delete record.standaloneGrade
  delete record.unlinkedGrade
}

function decode(source, persistRepair) {
  const data = JSON.parse(source)
  if (!data || data.version !== 1) throw new Error('请粘贴有效的学业数据备份')
  const validSeason = typeof data.currentTerm === 'string' && /^[0-3]-(秋季|冬季|春季|夏季)$/.test(data.currentTerm)
  const legacyTerm = Number.isInteger(data.currentTerm) && data.currentTerm >= 0 && data.currentTerm < 8
  if (data.currentTerm !== null && !validSeason && !legacyTerm) {
    throw new Error('备份中的当前学期无效')
  }
  const majorId = data.major ?? 'finance'
  if (!Object.hasOwn(GPAwayMajors, majorId)) throw new Error('备份中的专业无效')
  let repaired = migrateEconomics(data, majorId)
  const restored = defaults()
  if (data.major) restored.major = majorId
  if (typeof data.majorChange === 'string') restored.majorChange = data.majorChange
  if (Number.isInteger(data.enrollmentYear)) restored.enrollmentYear = data.enrollmentYear
  if (data.registrations) {
    restored.registrations = {}
    for (const [term, ids] of Object.entries(data.registrations)) {
      if (!/^[0-3]-(春季|秋季|夏季|冬季)$/.test(term) || !Array.isArray(ids) ||
          ids.some(id => typeof id !== 'string' || !findCourse('US', id, majorId))) throw new Error('注册课程备份无效')
      restored.registrations[term] = [...new Set(ids)]
    }
  }
  const registered = new Set(Object.values(restored.registrations || {}).flat())
  restored.currentTerm = data.currentTerm
  for (const system of ['US', 'China']) {
    const entry = data[system]
    if (!entry || typeof entry.rules !== 'string' || entry.rules.length > 4000 ||
        !entry.records || typeof entry.records !== 'object' || Array.isArray(entry.records)) {
      throw new Error(system + ' 备份结构无效')
    }
    parseRules(entry.rules)
    restored[system].rules = entry.rules
    for (const id of Object.keys(entry.records)) {
      const record = entry.records[id]
      if (record && record.status === 3) { record.status = 0; repaired = true }
      const course = findCourse(system, id, majorId)
      if (!course || !recordValid(record)) {
        throw new Error(system + ' 课程记录无效：' + id)
      }
      const clean = emptyRecord()
      Object.keys(clean).forEach(key => { clean[key] = record[key] })
      if (canEditCourseIdentity(course) || course.alternatives?.length) {
        for (const [field, limit] of [['courseName', 80], ['courseCode', 32]]) {
          if (typeof record[field] === 'string') clean[field] = record[field].trim().slice(0, limit)
        }
      }
      if (canEditCourseIdentity(course) && Number.isFinite(record.courseCredits) &&
          record.courseCredits >= 1 && record.courseCredits <= 12) {
        clean.courseCredits = record.courseCredits
      }
      Object.assign(clean, gradeFields(record))
      if (system === 'US') {
        const saved = record.unlinkedGrade
        if (saved && typeof saved.grade === 'string' && saved.grade.length <= 32 && [0, 1, 2].includes(saved.credit)) {
          clean.unlinkedGrade = gradeFields(saved)
        }
        if (hasCourseGrade(clean) && !registered.has(id)) {
          if (!restored.registrations || record.standaloneGrade === true) {
            // Transcript-only backups predate registration lists.
            clean.standaloneGrade = true
          } else {
            // Old removals left the grade behind. Preserve it separately because
            // older backups also allowed a minor grade to be entered independently.
            const archived = gradeFields(clean)
            clearCourseGrade(clean)
            clean.unlinkedGrade = archived
            clearCourseGrade(record)
            record.unlinkedGrade = archived
            repaired = true
          }
        }
      }
      if (record.retakes != null) {
        const registeredTerms = Retakes.terms.filter(t => restored.registrations?.[t]?.includes(id))
        if (!Array.isArray(record.retakes) || (system === 'US' && record.retakes.length >= registeredTerms.length)) {
          throw new Error('重修记录与注册学期不符')
        }
        clean.retakes = record.retakes.map((item,i) => {
          if (!item || !Retakes.terms.includes(item.term) ||
              (i && Retakes.terms.indexOf(item.term) <= Retakes.terms.indexOf(record.retakes[i-1].term)) ||
              (system === 'US' && item.term !== registeredTerms[registeredTerms.length - record.retakes.length + i]) ||
              typeof item.grade !== 'string' || item.grade.length > 32 || ![0,1,2].includes(item.credit)) {
            throw new Error('重修记录无效')
          }
          return { term:item.term, ...gradeFields(item) }
        })
      }
      restored[system].records[id] = clean
    }
  }
  if (repaired) persistRepair?.(data)
  return restored
}

module.exports = { statuses, creditOptions, getRecord, load, save, decode, clearCourseGrade, canEditCourseIdentity, isPlannedElective }
    return module.exports
  })((name => name === '../data/plan' ? plan : rules), storage)
  const readRecord = store.getRecord
  const hasCourseGrade = record =>
    [record.score, record.letterGrade, record.grade].some(value => typeof value === 'string' && value.trim() !== '')
  const currentTermKey = data => typeof data.currentTerm === 'number'
    ? Math.floor(data.currentTerm / 2) + (data.currentTerm % 2 ? '-春季' : '-秋季')
    : data.currentTerm
  const courseStatus = (data, system, id, record) => {
    if (system === 'China') return record.status
    if (hasCourseGrade(record)) return 2
    const term = data.registrations
      ? Object.keys(data.registrations).find(key => data.registrations[key].includes(id))
      : data.US.records[id]?.status === 1 ? '0-秋季' : undefined
    return term ? (term === currentTermKey(data) ? 1 : 3) : 0
  }
  store.statuses[2] = '已修'
  store.statuses[3] = '计划中'
  store.getRecord = (data, system, id, term) => {
    const raw = readRecord(data, system, id)
    const record = Retakes.view(raw, term)
    if (term && record.retakeTerm === term && !hasCourseGrade(record)) {
      return { ...record, status: term === currentTermKey(data) ? 1 : 3, confirmed:true }
    }
    return { ...record, status: courseStatus(data, system, id, record), confirmed: true }
  }
  const dependencies = { '../data/plan': plan, './store': store, './rules': rules }
  const progress = ((require) => {
    const module = { exports: {} }
    const plan = require('../data/plan')
const { getRecord, statuses } = require('./store')
const { parseRules, matchGrade } = require('./rules')

function recordedScore(record) {
  return [record.score, record.grade].find(value =>
    /^\d+(?:\.\d+)?$/.test(value) && Number(value) <= 100
  ) || ''
}

function courseResult(record, rules, course = {}) {
  const grade = record.status === 2 ? String(record.grade || '').trim().toUpperCase() : ''
  const rule = grade ? matchGrade(rules, grade) : null
  const order = ['F','D-','D','D+','C-','C','C+','B-','B','B+','A-','A','A+']
  const letter = rule && /^\d/.test(grade)
    ? rules.find(r => order.includes(r.key) && r.point === rule.point)?.key : grade
  const minimum = String(course.minimum || course.requirement || record.requirement || '').match(/^(?:≥|>=)?\s*([A-D][+-]?)$/)?.[1]
  const policyOK = course.id !== 'policy' || (record.visits >= 12 && record.minutes >= 1350)
  const valid = Boolean(grade && (rule || ['D-','D+','C-'].includes(grade)))
  const passed = valid && !['F','W','NP','I'].includes(grade) && letter !== 'F' && rule?.earnsCredit !== false
  const requirementMet = passed && policyOK && (!minimum || order.indexOf(letter) >= order.indexOf(minimum))
  return {
    point: course.countsCredits === false || course.countsGpa === false || ['W','NP','I'].includes(grade) ? null : rule?.point ?? null,
    earnsCredit: course.countsCredits !== false && passed && policyOK,
    requirementMet,
    needsRetake: Boolean(grade && (Retakes.eligible(record,rules,matchGrade) || (passed && !requirementMet))),
    unmatched: Boolean(grade && !rule && course.countsGpa !== false)
  }
}

function courseViews(data, system) {
  const rules = parseRules(data[system].rules)
  return plan[system].map(course => {
    const members = course.geGroup ? electiveMembers(data, course.id) : []
    if (members.length) {
      const { pair } = members[0].course
      const parts = pair.courses.map(part => {
        const member = members.find(item => item.course.code === part.code)
        const record = member && getRecord(data, system, member.id)
        return {
          credits: part.credits,
          code: part.code,
          score: record?.status === 2 ? recordedScore(record) : '',
          letter: record?.status === 2 ? (record.letterGrade || record.grade) : '',
          ...(record ? courseResult({ ...record, credit: 0 }, rules, { ...course, automaticCredit: false }) :
            { point: null, earnsCredit: false, unmatched: false })
        }
      })
      const completed = parts.every(part => part.earnsCredit)
      const status = completed ? 2 : 1
      return {
        ...course, confirmed: true, courseName: pair.title,
        courseCodes: pair.courses.map(part => part.code),
        credits: pair.credits, countedCredits: pair.credits, status, statusText: statuses[status],
        earnsCredit: completed, point: null, pointText: '—', gradeParts: parts
      }
    }
    const record = getRecord(data, system, course.id)
    const result = courseResult(record, rules, course)
    const credits = record.courseCredits ?? course.credits
    return Object.assign({}, course, record, result, {
      credits,
      countedCredits: course.countsCredits === false ? 0 : credits,
      statusText: result.needsRetake ? '重修' : record.confirmed ? statuses[record.status] : '待核对',
      pointText: result.point === null ? '—' : result.point.toFixed(2)
    })
  })
}

function summarize(courses) {
  let total = 0
  let completed = 0
  let fulfilled = 0
  let inProgress = 0
  let weighted = 0
  let gpaCredits = 0
  let unmatched = 0
  let plannedTotal = 0
  courses.forEach(course => {
    const credits = course.countedCredits === undefined ? course.credits : course.countedCredits
    plannedTotal += course.credits
    total += credits
    if (course.earnsCredit) completed += credits
    if (course.requirementMet ?? course.earnsCredit) fulfilled += credits
    if (course.status === 1) inProgress += credits
    for (const part of course.gradeParts || [{ ...course, credits }]) {
      if (part.point !== null) {
        gpaCredits += part.credits
        weighted += part.point * part.credits
      }
      if (part.unmatched) unmatched += 1
    }
  })
  const gpa = gpaCredits ? weighted / gpaCredits : null
  return {
    total, completed, inProgress, gpa, unmatched, plannedTotal,
    remaining: Math.max(0,total - fulfilled),
    percent: total ? Math.min(100,Math.round(fulfilled / total * 100)) : 0,
    gpaText: gpa === null ? '—' : gpa.toFixed(2)
  }
}

module.exports = { courseViews, courseResult, summarize, recordedScore }
    return module.exports
  })(name => dependencies[name])
  return { plan, useMajor, getMajor, findCourse, electiveComponent, electiveMembers, ...rules, ...store, ...progress, storage, hasCourseGrade, courseStatus, currentTermKey, referenceRules: policy.referenceRules }
})();
(() => {
  'use strict'

  const { plan, findCourse, electiveComponent, electiveMembers, courseViews, summarize, recordedScore, getRecord, parseRules, decode, canEditCourseIdentity, isPlannedElective } = Core
  const systems = { US: '美方', China: '中方' }
  const termCaps = { 秋季: 19, 冬季: 4, 春季: 19, 夏季: 7 }
  const registrationSeasonGroups = [
    { name: '大学期', seasons: ['秋季', '春季'] },
    { name: '小学期', seasons: ['冬季', '夏季'] }
  ]
  const normalizeCode = value => String(value || '').toUpperCase().replace(/\s+/g, '')
  const courseKey = code => normalizeCode(code).replace(/^ECO(?=\d)/, 'ECON')
  const catalogByCode = new Map(Object.entries(courseCatalog).map(([code, entry]) => [courseKey(code), entry]))
  const majorCourseByCode = new Map(Object.values(GPAwayMajors).flatMap(major =>
    Object.values(major.terms || {}).flat().filter(([code]) => /^[A-Z]+ \d{4}[A-Z]?$/.test(code))
      .map(([code, name]) => [courseKey(code), name])))
  const minorCourseByCode = new Map(minorPlans.flatMap(minor => minor.groups.flatMap(group =>
    (group.courses || []).map(([code, name, credits]) => [courseKey(code), [name, credits]]))))
  const referenceScoreRules = Core.parseRules(Core.referenceRules.US)
  const $ = id => document.getElementById(id)
  const currentSearch = () => $(system === 'China' ? 'china-course-search' : 'course-search')
  const escape = value => String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character])
  const statusClass = status => ['', ' in-progress', ' complete', ' scheduled'][status] || ''
  const disclosureLabel = '<span class="expand-label" aria-hidden="true"><span class="when-closed">展开</span><span class="when-open">收起</span></span>'
  const line = (label, value) => `<div class="line-item"><span>${label}</span><strong>${value}</strong></div>`
  const termLabel = term => term.year + ' · ' + term.season
  const defaultGroups = {
    get US() { return [...plan.years.map((_, index) => 'year-' + index), ...plan.semesters.map(term => 'term-' + term.index)] },
    China: plan.categories.map((_, index) => 'category-' + index)
  }
  const courseDisclosure = { US: new Set(defaultGroups.US), China: new Set(defaultGroups.China) }
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const phoneLayout = matchMedia('(max-width: 760px)')
  const folding = new WeakMap()

  let data = Core.load()
  Core.useMajor(data.major)
  courseDisclosure.US = new Set(defaultGroups.US)
  let page = 'home'
  let system = 'US', chinaGuide = false
  let activeCourse = null
  let editTerm
  let identityOnly = false
  let gradeMode = 'letter'
  let activeRules = null
  let pendingImport = null
  let importSequence = 0
  let registrationTerm = Core.currentTermKey(data) || '0-秋季'
  let usView = 'registered'
  let selectedMinor = ''
  let pendingRemoval
  const selectedRegistrations = new Set()
  const selectedElectives = new Map()
  const removalWords = ['amber', 'breeze', 'cedar', 'coral', 'fern', 'harbor', 'maple', 'pearl', 'river', 'willow']
  let toastTimer
  const revealing = new WeakMap()
  const closing = new WeakMap()
  const motionTokens = new Map()
  function readMotionTokens() {
    const style = getComputedStyle(document.documentElement)
    for (const token of ['ease-out', 'ease-in', 'dialog-enter-scale', 'dialog-exit-scale',
      'dialog-enter-duration', 'dialog-exit-duration', 'page-enter-duration', 'page-enter-offset']) {
      motionTokens.set(token, style.getPropertyValue('--' + token).trim())
    }
  }
  readMotionTokens()
  for (const query of ['(max-width: 760px)', '(max-width: 1180px)', '(max-width: 1400px) and (any-pointer: coarse)']) {
    matchMedia(query).addEventListener('change', readMotionTokens)
  }
  const motionValue = name => motionTokens.get(name)
  const motionNumber = name => parseFloat(motionValue(name))
  const preparedPages = new Set()
  const registrationTemplates = new Map()
  const catalogTemplates = new Map()
  let mountedRegistrationTemplate
  let warmPending = false

  function enter(element, distance = 12) {
    const previous = revealing.get(element)
    const live = previous?.playState === 'running' ? getComputedStyle(element) : null
    const start = live && { opacity: live.opacity, translate: live.translate, scale: live.scale }
    previous?.cancel()
    if (reducedMotion.matches) return
    const sheet = element instanceof HTMLDialogElement
    const translation = Math.min(distance, motionNumber('page-enter-offset'))
    const startFrame = sheet
      ? { opacity: .58, scale: motionValue('dialog-enter-scale') }
      : { opacity: distance ? .83 : .65, translate: `0 ${translation}px` }
    const endFrame = sheet ? { opacity: 1, scale: 1 } : { opacity: 1, translate: '0 0' }
    const animation = element.animate([start || startFrame, endFrame], {
      duration: motionNumber(sheet ? 'dialog-enter-duration' : 'page-enter-duration'), easing: motionValue('ease-out')
    })
    revealing.set(element, animation)
    return animation
  }

  function exit(element, duration, frame) {
    const visual = getComputedStyle(element)
    const start = { opacity: visual.opacity, translate: visual.translate, scale: visual.scale }
    revealing.get(element)?.cancel()
    if (reducedMotion.matches) return
    return element.animate([start, frame], { duration, easing: motionValue('ease-in'), fill: 'forwards' })
  }

  function closeDialog(dialog) {
    if (!dialog?.open) return
    const settingsTransition = window.__gpawayCloseSettingsDetail?.(dialog)
    if (settingsTransition) return settingsTransition
    if (closing.has(dialog)) return closing.get(dialog)
    if (reducedMotion.matches) {
      revealing.get(dialog)?.cancel()
      dialog.close()
      return
    }
    dialog.dataset.closing = 'true'
    const animation = exit(dialog, motionNumber('dialog-exit-duration'), { opacity: 0, scale: motionValue('dialog-exit-scale') })
    const done = animation.finished.catch(() => {}).then(() => {
      if (dialog.open) dialog.close()
      animation.cancel()
      delete dialog.dataset.closing
      closing.delete(dialog)
    })
    closing.set(dialog, done)
    return done
  }

  function celebrateCourseCompletion() {
    if (reducedMotion.matches) return
    document.querySelector('.course-confetti')?.remove()
    const confetti = document.createElement('canvas')
    const context = confetti.getContext('2d')
    if (!context) return
    confetti.className = 'course-confetti'
    confetti.setAttribute('aria-hidden', 'true')
    document.body.append(confetti)
    const { width, height } = confetti.getBoundingClientRect()
    const density = Math.min(devicePixelRatio, 1.5)
    confetti.width = Math.round(width * density)
    confetti.height = Math.round(height * density)
    context.scale(density, density)

    // Simulate in viewport units so the two bursts reach the center on wide and narrow screens.
    const particles = Array.from({ length: 96 }, (_, index) => {
      const right = index % 2
      const angle = .35 + Math.random() * .9
      const speed = 1.45 + Math.random() * 1.25
      return {
        x: right ? 1 : 0,
        y: .81 + Math.random() * .085,
        vx: (right ? -1 : 1) * Math.cos(angle) * speed,
        vy: -Math.sin(angle) * speed,
        delay: Math.random() ** 2 * .25,
        drag: .36 + Math.random() * .42,
        phase: Math.random() * Math.PI * 2,
        spin: (Math.random() - .5) * 12,
        flutter: 7 + Math.random() * 10,
        size: 3 + Math.random() * 5,
        front: ['#333', '#707070', '#b5b5b5', '#f4f4f4'][index % 4]
      }
    })
    const start = performance.now()
    let previousTime = start
    function frame(now) {
      if (!confetti.isConnected) return
      const elapsed = (now - start) / 1000
      const dt = Math.min((now - previousTime) / 1000, .033)
      previousTime = now
      context.clearRect(0, 0, width, height)
      let active = false
      for (const piece of particles) {
        const age = elapsed - piece.delay
        if (piece.y > 1.04 && piece.vy > 0) continue
        active = true
        if (age < 0) continue

        // Gravity and quadratic drag, with projected area changing as the paper flips.
        const flip = Math.cos(piece.phase + age * piece.flutter)
        const air = piece.drag * (.65 + Math.abs(flip) * .7) * Math.hypot(piece.vx, piece.vy)
        const sway = Math.sin(piece.phase + age * piece.flutter * .8) * .38
        piece.vx += (sway - air * piece.vx) * dt
        piece.vy += (1.02 - air * piece.vy) * dt
        piece.x += piece.vx * dt
        piece.y += piece.vy * dt

        context.save()
        context.translate(piece.x * width, piece.y * height)
        context.rotate(piece.phase + piece.spin * age)
        context.scale(Math.max(.12, Math.abs(flip)), 1)
        context.fillStyle = flip < 0 ? '#969696' : piece.front
        context.fillRect(-piece.size / 2, -piece.size * .75, piece.size, piece.size * 1.5)
        context.restore()
      }
      if (active && elapsed < 4.5) requestAnimationFrame(frame)
      else confetti.remove()
    }
    requestAnimationFrame(frame)
  }

  function toggleDetails(details) {
    const opening = !(folding.get(details)?.opening ?? details.open)
    if (opening && (details.dataset.overview || details.classList.contains('registration-year'))) {
      const peers = details.dataset.overview ? document.querySelectorAll('[data-overview]') : details.parentElement.children
      for (const other of peers) {
        if (other !== details && (folding.get(other)?.opening ?? other.open)) {
          animateDetails(other, false)
        }
      }
    }
    animateDetails(details, opening)
  }

  function animateDetails(details, opening) {
    const height = details.getBoundingClientRect().height
    const previous = folding.get(details)
    previous?.animation.cancel()
    if (reducedMotion.matches) {
      details.open = opening
      details.removeAttribute('data-folding-closed')
      details.style.overflow = ''
      folding.delete(details)
      return
    }
    details.open = true
    details.style.overflow = 'hidden'
    const target = opening ? details.getBoundingClientRect().height :
      details.querySelector('summary').getBoundingClientRect().height +
      parseFloat(getComputedStyle(details).borderTopWidth) + parseFloat(getComputedStyle(details).borderBottomWidth)
    details.toggleAttribute('data-folding-closed', !opening)
    const animation = details.animate([{ height: height + 'px' }, { height: target + 'px' }], {
      duration: motionNumber('page-enter-duration') + 60, easing: motionValue('ease-out')
    })
    folding.set(details, { opening, animation })
    animation.onfinish = () => {
      if (folding.get(details)?.animation !== animation) return
      details.open = opening
      details.removeAttribute('data-folding-closed')
      details.style.overflow = ''
      folding.delete(details)
    }
  }

  function startCourses(key) {
    if (page === 'courses') rememberGroups()
    system = key
    chinaGuide = false
    chinaForecast = false
    if (key === 'US') {
      usView = 'registered'
      registrationTerm = Core.currentTermKey(data) || '0-秋季'
      currentSearch().value = ''
    }
    courseDisclosure[key] = new Set(defaultGroups[key])
    if (page === 'courses') renderCourses(true)
    else openPage('courses')
    window.__gpawaySafeFocus?.(currentSearch(), { preventScroll: true })
  }

  function message(id, text) {
    const element = $(id)
    const appearing = element.hidden && text
    element.textContent = text
    element.hidden = !text
    if (appearing) enter(element, 4)
  }

  function renderToast(text, undo) {
    if (window.__gpawayRenderToast) {
      window.__gpawayRenderToast(text, undo)
      return
    }
    const toast = $('toast')
    toast.textContent = text
    if (undo) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'toast-undo'
      button.textContent = '撤销'
      button.addEventListener('click', undo, { once: true })
      toast.append(button)
    }
  }

  function announce(text, undo) {
    clearTimeout(toastTimer)
    const toast = $('toast')
    renderToast(text, undo)
    toast.classList.remove('is-leaving', 'is-entering')
    void toast.offsetWidth
    toast.classList.add('is-entering')
    toastTimer = setTimeout(() => {
      toast.classList.replace('is-entering', 'is-leaving')
      toastTimer = setTimeout(() => {
        renderToast('')
        toast.classList.remove('is-leaving')
      }, reducedMotion.matches ? 0 : 180)
    }, undo ? 8000 : 2400)
  }

  function saveData(next) {
    try {
      Core.save(next, data.majorChange || '')
      if (window.__gpawayActiveAccount?.cloud) window.__gpawayCloud?.save()
    } catch (error) {
      if (error.name === 'MajorChangedError') throw error
      throw new Error('浏览器无法保存记录。请检查本地存储权限或空间。')
    }
    if (next.major !== data.major) {
      Core.useMajor(next.major)
      courseDisclosure.US = new Set(defaultGroups.US)
      selectedMinor = ''
      selectedRegistrations.clear()
      selectedElectives.clear()
    }
    data = next
    preparedPages.clear()
    registrationTemplates.clear()
    catalogTemplates.clear()
    searchIndex = undefined
    message('storage-warning', '')
  }

  function updateData(change) {
    const next = JSON.parse(JSON.stringify(data))
    change(next)
    saveData(next)
  }

  function openPage(next) {
    if (page === next) return
    if (page === 'courses') rememberGroups()
    page = next
    render()
    for (const name of ['home', 'courses', 'settings']) {
      $(name + '-page').hidden = name !== next
    }
    for (const button of document.querySelectorAll('nav [data-page]')) {
      if (button.dataset.page === next) button.setAttribute('aria-current', 'page')
      else button.removeAttribute('aria-current')
    }
    $('course-navigation').toggleAttribute('data-active', page === 'courses')
    if (page !== 'courses') {
      $('course-navigation').querySelector('[aria-current="page"]')?.removeAttribute('aria-current')
    }
    window.scrollTo(0, 0)
    enter($(next + '-page'))
  }

  // Include completed registrations in GPA only. Degree progress stays plan-based.
  function withRegisteredGrades(system, courses) {
    if (system !== 'US') return courses
    const rules = parseRules(data.US.rules)
    const seen = new Set(courses.map(c => c.id))
    for (const c of courses) {
      if (c.gradeParts) for (const member of electiveMembers(data, c.id)) seen.add(member.id)
    }
    const result = courses.slice()
    for (const id of Object.values(data.registrations || {}).flat()) {
      if (seen.has(id)) continue
      seen.add(id)
      const c = registrationCourse(id)
      if (!c || c.status !== 2 || !(c.credits > 0) || courseCreditNote(c)) continue
      const code = normalizeCode(courseIdentity(c, c).code)
      if (/^(ESL|ENG1300$)/.test(code)) continue
      result.push({ ...c, ...Core.courseResult(c, rules, c) })
    }
    return result
  }

  function overviewCard(key, courses, open) {
    const stats = summarize(courses)
    const title = systems[key] + '课程'
    const isUS = key === 'US'
    const current = Core.currentTermKey(data)
    const currentIds = isUS && current ? registrationData()[current] || [] : []
    const graded = withRegisteredGrades(key, courses)
    // Term GPA uses each attempt from this term, including individual paired electives.
    const termRules = isUS && current ? parseRules(data.US.rules) : []
    const currentCourses = [...new Set(currentIds)].map(id => registrationCourse(id,current))
      .filter(Boolean).map(c => ({...c,...Core.courseResult(c,termRules,c)}))
    const policy = getRecord(data, 'China', 'policy')
    const detail = isUS ? `
      ${line('当前学期绩点', summarize(currentCourses).gpaText)}
      <p class="field-hint">${current ? escape(registrationTermLabel(current)) : '<button class="inline-link" data-page="settings">设置当前学期</button>'}</p>
      ${line('专业最低绩点', Core.getMajor(data.major).minimum?.toFixed(2) || '见官方计划')}
      <div class="detail-block">
        <h3>各学年学分进度</h3>
        ${plan.years.map(year => {
          const yearly = summarize(courses.filter(course => course.year === year))
          return `<div class="year-line"><div class="year-label"><span>${year}</span><span>${yearly.completed} / ${yearly.total}</span></div>
            <progress value="${yearly.completed}" max="${yearly.total}" aria-label="${year}学分进度"></progress></div>`
        }).join('')}
      </div>` : `
      <div class="detail-block">
        <h3>形势与政策</h3>
        ${line('参加次数', policy.visits + ' / 12 次')}
        ${line('累计时长', policy.minutes + ' / 1350 分钟')}
      </div>`

    return `<section class="card overview-card${isUS ? '' : ' china'}">
      <header class="card-head">
        <h2>${title}</h2>
        <button class="button manage-courses" data-start="${key}" aria-label="管理${title}">管理课程</button>
      </header>
      <div class="overview-content">
        <div class="metrics">
          <div><p class="metric-label">累计绩点</p><p class="metric-value">${summarize(graded).gpaText}</p></div>
          <div><p class="metric-label">已获学分</p><p class="metric-value">${stats.completed} <small>/ ${stats.total}</small></p></div>
        </div>
        <div class="overview-progress" role="progressbar" aria-label="${title}学分完成率"
          aria-valuenow="${Math.min(100, stats.percent)}" aria-valuetext="${stats.percent}%"
          style="--progress: ${Math.min(100, stats.percent)}%">
          <strong>${stats.percent}%</strong><span>完成率</span>
        </div>
      </div>
      <details class="disclosure" data-overview="${key}"${open ? ' open' : ''}>
        <summary><span>学分与学期详情</span><span class="disclosure-control">${disclosureLabel}</span></summary>
        <div class="detail-body">
          ${line('在修学分', stats.inProgress)}
          ${line('剩余学分（含在修）', stats.remaining)}
          ${detail}
          ${stats.unmatched ? `<p class="field-hint">${stats.unmatched} 门课程的成绩待配置绩点规则。</p>` : ''}
        </div>
      </details>
    </section>`
  }

  function renderHome() {
    const open = new Set(Array.from($('overview').querySelectorAll('details[open]'), item => item.dataset.overview))
    const us = courseViews(data, 'US')
    const china = courseViews(data, 'China')
    $('overview').innerHTML = overviewCard('US', us, open.has('US')) + overviewCard('China', china, open.has('China'))
    $('getting-started').hidden = us.concat(china).some(c => c.status > 0) ||
      Object.values(data.registrations || {}).some(ids => ids.length > 0)
  }

  function officialCourseTitle(code) {
    const key = courseKey(code)
    if (!key) return undefined
    const formatted = key.replace(/^([A-Z]+)(\d{3,4}[A-Z]?)$/, '$1 $2')
    return catalogByCode.get(key)?.[0] || GPAwayMajorOptions[formatted] ||
      GPAwayGE.find(formatted)?.title || minorCourseByCode.get(key)?.[0] || majorCourseByCode.get(key)
  }

  function alternativeTitle(code) {
    return GPAwayMajorOptions[code] || officialCourseTitle(code) || '选修课程'
  }

  function courseIdentity(course, record) {
    if (course.alternatives?.length) {
      const code = course.alternatives.find(candidate => normalizeCode(candidate) === normalizeCode(record.courseCode))
      return { name: code ? alternativeTitle(code) : course.name, code: code || '' }
    }
    if (!canEditCourseIdentity(course)) return { name: course.name, code: course.code }
    const code = record.courseCode ?? (course.geGroup && !course.slotId ? '' : course.code)
    const officialName = course.system === 'US' && officialCourseTitle(record.courseCode)
    const name = (officialName || record.courseName || course.name).replace(/^(体育|艺术)\s*[：·]\s*/, '')
    return { name: /^第\s*\d+\s*门$/.test(name) ? '待注册' : name, code }
  }

  function courseCreditNote(course) {
    if (course.countsCredits === false) return '不计入学分和绩点'
    return course.countsGpa === false ? '不计入绩点' : ''
  }

  function gradeSummary(scoreLabel, score, letter, point) {
    const text = `${scoreLabel} ${score || '—'} · 等第 ${letter || '—'} · 绩点 ${point || '—'}`
    return `<span class="course-grade-summary">${escape(text)}</span>`
  }

  function electiveGradeSummary(course) {
    const graded = course.gradeParts.filter(part => part.score !== '' || part.letter)
    if (!graded.length) return ''
    const rules = parseRules(data[course.system].rules)
    if (graded.length > 1 && graded.every(part => part.score !== '')) {
      const mean = graded.reduce((sum, part) => sum + Number(part.score), 0) / graded.length
      const score = String(Number(mean.toFixed(2)))
      const { grade } = scoreConversion(score, course.system, rules)
      const point = (Core.matchGrade(rules, score) || Core.matchGrade(rules, grade))?.point
      return gradeSummary('均分', score, grade, point?.toFixed(2))
    }

    const withScore = graded.find(part => part.score !== '')
    const results = graded.map(part => {
      const letter = part.letter && !recordedScore({ grade: part.letter })
        ? part.letter : scoreConversion(part.score, course.system, rules).grade
      const point = part.point ?? Core.matchGrade(rules, letter)?.point
      const prefix = graded.length > 1 ? part.code + ' ' : ''
      return {
        letter: prefix + (letter || '—'),
        point: prefix + (point?.toFixed(2) || '—')
      }
    })
    return gradeSummary('成绩', withScore?.score, results.map(result => result.letter).join('、'),
      results.map(result => result.point).join('、'))
  }

  function courseSummary(course, showGrade = false, showCodeBlocks = false, note = "") {
    const { name, code } = courseIdentity(course, course)
    const creditNote = courseCreditNote(course)
    const credits = Number.isFinite(course.credits) ? course.credits + ' 学分' : ''
    const codes = course.courseCodes || [code !== name ? code : ''].filter(Boolean)
    const boxed = showCodeBlocks && codes.length > 0
    const meta = boxed
      ? codes.map(number => `<span class="course-code-block">${escape(number)}</span>`).join(' ') +
        (credits ? ` <span class="course-pair-credits">${escape(credits)}</span>` : '')
      : escape([codes.join(' / '), credits].filter(Boolean).join(' · '))
    let gradeLine = showGrade && course.gradeParts ? electiveGradeSummary(course) : ''
    if (showGrade && !course.gradeParts && (course.grade || course.score || course.letterGrade)) {
      const raw = course.grade || ''
      const legacyScore = /^\d+(?:\.\d+)?$/.test(raw)
      const score = recordedScore(course)
      const rules = parseRules(data[course.system].rules)
      const conversion = scoreConversion(score, course.system, rules)
      const letter = course.letterGrade ?? (legacyScore ? conversion.grade : raw)
      const effective = legacyScore && !conversion.configured ? conversion.grade : raw
      const point = Core.matchGrade(rules, effective)?.point
      const displayedPoint = creditNote ? 'P' : point == null ? '—' : point.toFixed(2)
      gradeLine = gradeSummary('成绩', score, letter, displayedPoint)
    }
    return `<span><span class="course-title">${escape(name).replace(/([（(][^）)]*学分[^）)]*[）)])/g, '<span class="credit-paren">$1</span>')}</span><span class="course-meta${boxed ? ' course-meta-paired' : ''}">${meta}
      ${creditNote ? `<span class="course-credit-note">${creditNote}</span>` : ''}</span>${gradeLine}${note ? '<span class="course-meta">' + escape(note) + '</span>' : ''}</span>`
  }

  function retakeOptions(course) {
    if (!course || !Core.courseResult(course, parseRules(data[course.system].rules), course).needsRetake) return []
    const from = course.system === 'China' ? course.retakeTerm : registrationTerm
    return Retakes.options(data, course.id, from, course.system)
  }

  let pendingRetake
  function retakeSource(id, key) {
    return key === 'China' ? courseViews(data, key).find(c => c.id === id) : registrationCourse(id, registrationTerm)
  }
  function openRetake(id) {
    const course = retakeSource(id, system)
    const options = retakeOptions(course)
    if (!options.length) return
    const from = system === 'China' ? course.retakeTerm : registrationTerm
    pendingRetake = {id, key:system, from, account:window.__gpawayActiveAccount?.keyId}
    const select = $('retake-term')
    select.replaceChildren(...options.map(key => new Option(registrationTermLabel(key),key)))
    const current = Core.currentTermKey(data)
    if (options.includes(current)) select.value = current
    const {name, code} = courseIdentity(course,course)
    $('retake-course').textContent = name
    $('retake-meta').textContent = [code !== name ? code : '', from && registrationTermLabel(from),
      '原成绩 ' + (course.letterGrade || course.grade)].filter(Boolean).join(' · ')
    $('retake-note').textContent = courseCreditNote(course)
      ? '原成绩将保留，本课程重修后仍不计入绩点。'
      : '录入重修成绩后，累计绩点将按新成绩计算。原成绩保留在修读记录中。'
    message('retake-error','')
    openDialog($('retake-dialog'))
  }

  $('retake-form').addEventListener('submit', window.gpAction(async event => {
    event.preventDefault()
    if (!pendingRetake || !$('retake-dialog').open || $('retake-dialog').dataset.closing) return
    const {id,from,account,key} = pendingRetake
    const target = $('retake-term').value
    try {
      if (account !== window.__gpawayActiveAccount?.keyId || system !== key ||
          (key === "US" && registrationTerm !== from) || !retakeOptions(retakeSource(id,key)).includes(target)) throw new Error('课程已变更，请重新选择')
      updateData(next => Retakes.schedule(next,id,from,target,key))
    } catch (error) {
      message('retake-error',error.message)
      return
    }
    pendingRetake = null
    if (key === 'US') registrationTerm = target
    await closeDialog($('retake-dialog'))
    renderCourses(true)
    announce('重修课程已添加至' + registrationTermLabel(target))
  }))

  function chinaCourseRows(course) {
    const attempts = Retakes.history(course)
    if (!attempts.length) return courseRow(course)
    return ['original', ...attempts.map(item => item.term)].map(term => {
      const record = getRecord(data, 'China', course.id, term)
      return courseRow({...course, ...record, retakeTerm:record.retakeTerm,
        statusText:Core.statuses[record.status]}, false, term)
    }).join('')
  }

  function courseRow(course, readOnly = false, attempt = '') {
    const badge = statusClass(course.status)
    const latest = Retakes.latest(course)
    const note = attempt ? (attempt === 'original' ? '首次修读' : '重修 · ' + registrationTermLabel(attempt)) :
      latest && !readOnly
      ? (course.retakeTerm === latest.term ? '重修' :
        (Retakes.graded(latest) ? '已重修 · ' : '已安排重修 · ') + registrationTermLabel(latest.term)) : ''
    const content = courseSummary(course, true, false, note)
    const retry = !readOnly && retakeOptions(course).length
      ? '<button type="button" class="badge retake-action" data-retake="' + escape(course.id) + '">重修</button>' : ''
    const label = Core.courseResult(course,parseRules(data[course.system].rules),course).needsRetake ? '重修' : course.statusText
    const status = `<span class="badge${badge}">${label}</span>`
    const attributes = `data-course="${escape(course.id)}" data-curriculum="${course.system}"`
    if (readOnly) {
      return `<div class="course-button planned-course" ${attributes}>${content}<span class="course-actions">${status}</span></div>`
    }
    if (course.system === 'US') {
      return `<div class="course-button registered-course" ${attributes}>${content}
        <div class="course-actions">
          <button class="edit-label" data-course="${escape(course.id)}" data-curriculum="US">编辑</button>
          ${retry || status}
          <button class="remove-label" data-unregister="${escape(course.id)}">移除</button>
        </div>
      </div>`
    }
    if (retry || attempt) {
      const cancel = course.retakeTerm && latest?.term === attempt && !Retakes.graded(latest)
        ? '<button type="button" class="remove-label" data-cancel-retry="' + escape(course.id) + '">取消重修</button>' : ''
      return '<div class="course-button">' + content + '<div class="course-actions">' + (retry || status) +
        '<button class="edit-label" ' + attributes + ' data-attempt="' + escape(attempt) + '">编辑</button>' + cancel + '</div></div>'
    }
    return `<button class="course-button" ${attributes}>${content}<span class="course-actions"><span class="edit-label">编辑</span>${status}</span></button>`
  }

  function group(key, title, credits, contents) {
    return `<details class="card group" data-group="${key}">
      <summary><span class="group-title">${title}</span><span class="group-meta"><span>${credits} 学分</span> ${disclosureLabel}</span></summary>
      <div class="group-body">${contents}</div>
    </details>`
  }

  function rememberGroups() {
    if (system === 'US' && usView !== 'planned') return
    if (currentSearch().value.trim()) return
    const groups = Array.from($('course-list').querySelectorAll('details[data-group]'))
    courseDisclosure[system] = new Set(groups.filter(item => folding.get(item)?.opening ?? item.open).map(item => item.dataset.group))
  }

  function catalogTemplate(curriculum) {
    if (catalogTemplates.has(curriculum)) return catalogTemplates.get(curriculum)
    const template = document.createElement('template')
    const courses = courseViews(data, curriculum)
    template.innerHTML = curriculum === 'US' ? plan.years.map((year, index) => {
      const yearly = courses.filter(course => course.year === year)
      const terms = plan.semesters.filter(term => term.year === year).map(term => {
        const semester = yearly.filter(course => course.term === term.index)
        const stats = summarize(semester)
        const key = 'term-' + term.index
        return `<details class="term" data-group="${key}">
          <summary><span class="term-label">${term.season}<span class="term-meta">${stats.total} 学分 · 学期绩点 ${stats.gpaText}</span></span><span class="disclosure-control">${disclosureLabel}</span></summary>
          ${semester.map(course => courseRow(course, true)).join('')}
        </details>`
      }).join('')
      return group('year-' + index, year, summarize(yearly).total, terms)
    }).join('') : plan.categories.map((category, index) => {
      const list = courses.filter(course => course.category === category)
      return group('category-' + index, category, summarize(list).total, list.map(chinaCourseRows).join(''))
    }).join('')
    catalogTemplates.set(curriculum, template)
    return template
  }

  function displayForecastScore(output, value) {
    const previous = output.getAttribute('aria-label')
    if (previous === value) return
    output.setAttribute('aria-label', value)
    const animate = previous && !matchMedia('(prefers-reduced-motion: reduce)').matches && output.animate
    if (value === "—") {
      output.textContent = output.dataset.empty
      return
    }
    const offset = Number(value) > Number(previous) ? 100 : -100
    output.replaceChildren(...Array.from(value, (digit, i) => {
      if (digit === '.') return digit
      const slot = document.createElement('span')
      slot.className = 'forecast-digit'
      slot.setAttribute('aria-hidden', 'true')
      const current = document.createElement('i')
      current.textContent = digit
      slot.append(current)
      if (animate && previous[i] !== digit) {
        const old = document.createElement('i')
        old.dataset.previous = previous === '—' ? '' : previous[i]
        slot.append(old)
        const timing = {duration:560, delay:i*42, fill:'both', easing:'cubic-bezier(.16,1,.3,1)'}
        current.animate([{transform:'translateY('+offset+'%)'}, {transform:'translateY(0)'}], timing)
        old.animate([{transform:'translateY(0)'}, {transform:'translateY('+(-offset)+'%)'}], timing).onfinish = () => old.remove()
      }
      return slot
    }))
  }

  // Session-only projections. Never write hypothetical grades to course records.
  const forecasts = { US: new Map(), China: new Map() }
  let chinaForecast = false
  function renderForecast(list) {
    const forecastGrades = forecasts[system]
    const registrations = system === "US" ? data.registrations || {} : {}
    const rules = parseRules(data[system].rules)
    const letters = rules.filter(r => !r.range && r.upperExclusive === null && r.point != null)
    const courses = withRegisteredGrades(system, courseViews(data, system))
    const covered = new Set(courses.map(c => c.id))
    const terms = new Map()
    for (const [key,ids] of Object.entries(registrations)) {
      for (const id of ids) terms.set(id, registrationTermLabel(key))
    }
    const rows = []
    function add(course, part, id, status, title, code, term) {
      const retry = Retakes.latest(data[system].records[id])
      const pending = retry && !Retakes.graded(retry)
      if (pending) {
        title += '（重修）'
        terms.set(id, registrationTermLabel(retry.term))
        status = retry.term === Core.currentTermKey(data) ? 1 : 3
      }
      if ((status !== 1 && status !== 3) || courseCreditNote(course) || !(part.credits > 0) ||
          (system === 'US' && /^(ESL|ENG1300$)/.test(normalizeCode(code)))) return
      const key = JSON.stringify([data.major,id,code,pending ? retry.term : null])
      rows.push({ part, original:part.point, key, status: status === 1 ? 1 : 0, term: terms.get(id) || term, title, code })
    }
    for (const c of courses) {
      const term = [c.year,c.semester].filter(Boolean).join(' · ')
      if (system === 'US' && c.gradeParts) {
        const members = electiveMembers(data,c.id)
        for (const part of c.gradeParts) {
          const member = members.find(m => m.course.code === part.code)
          if (member) covered.add(member.id)
          const status = member ? getRecord(data,'US',member.id).status : 0
          add(c,part,member?.id || c.id,status,GPAwayGE.find(part.code)?.title || part.code,part.code,term)
        }
      } else {
        const {name,code} = courseIdentity(c,c)
        add(c,c,c.id,c.status,name,code,term)
      }
    }
    // Registrations outside the four-year plan, including minor and catalog courses.
    for (const [term,ids] of Object.entries(registrations)) {
      for (const id of ids) {
        if (covered.has(id)) continue
        covered.add(id)
        const c = registrationCourse(id)
        if (!c || c.status === 2) continue
        const {name,code} = courseIdentity(c,c)
        const part = {...c, point:null}
        courses.push(part)
        add(c,part,id,c.status,name,code,registrationTermLabel(term))
      }
    }
    const current = summarize(courses).gpaText
    const choices = letters.map(r => '<option value="'+escape(r.key)+'">'+escape(r.key)+'</option>').join('')
    const editable = []
    const group = (status,title) => {
      const items = rows.filter(r => r.status === status)
      if (!items.length) return ''
      return `<section class="card forecast-group"><h2>${title} · ${items.length} 门</h2>${items.map(r => {
        editable.push(r)
        const meta = [r.code, Number.isFinite(r.part.credits) ? r.part.credits+' 学分' : '', r.term].filter(Boolean).join(' · ')
        return `<div class="forecast-row"><div><strong>${escape(r.title)}</strong><span class="course-meta">${escape(meta)}</span></div>
          <select aria-label="${escape(r.title+' '+meta+' 预设成绩')}"><option value="">未预设</option>${choices}</select></div>`
      }).join('')}</section>`
    }
    list.innerHTML = `<div class="forecast">
      <section class="card forecast-total"><div class="forecast-label">预计累计绩点</div><div class="forecast-result"><output data-empty="${rows.length ? '选择字母成绩后即可试算' : '暂无可预设的课程'}" aria-live="polite" aria-atomic="true"></output><span class="forecast-delta" hidden></span></div>
      <div class="forecast-base">${current === '—' ? '' : '当前绩点 ' + current + ' · '}<span></span></div>
      <button type="button" class="button" disabled>清空预设</button></section>
      <p class="field-hint">仅计入已出成绩和已预设的课程。刷新后清空，不影响正式成绩。</p>
      ${group(1,'正在修读')}${group(0,'计划课程')}
      ${rows.length ? '' : `<p>${system === 'China' ? '请先在「课程记录」中将计入绩点的课程设为在修' : '请先在「注册课程」中添加课程'}</p>`}</div>`
    const reset = list.querySelector('.forecast-total button')
    const update = () => {
      let count = 0
      for (const r of rows) {
        const selected = letters.find(l => l.key === forecastGrades.get(r.key))
        r.part.point = selected?.point ?? r.original ?? null
        if (selected) count++
      }
      const value = summarize(courses).gpaText
      displayForecastScore(list.querySelector('.forecast-total output'), value)
      const delta = list.querySelector('.forecast-delta')
      const diff = Number(value) - Number(current)
      delta.hidden = !Number.isFinite(diff) || Math.abs(diff) < .005
      delta.textContent = delta.hidden ? '' : '较当前 ' + (diff > 0 ? '+' : '') + diff.toFixed(2)
      list.querySelector('.forecast-base span').textContent = '已预设 '+count+' 门'
      const total = reset.closest('.forecast-total')
      total.querySelector('.forecast-label').textContent = !count && current !== '—' ? '当前累计绩点' : '预计累计绩点'
      total.querySelector('.forecast-base').hidden = !count
      reset.hidden = reset.disabled = !count
    }
    const controls = list.querySelectorAll('.forecast-row select')
    controls.forEach((select,i) => {
      const key = editable[i].key
      select.value = forecastGrades.get(key) || ''
      if (select.selectedIndex < 0) select.selectedIndex = 0
      select.onchange = () => {
        if (select.value) forecastGrades.set(key,select.value)
        else forecastGrades.delete(key)
        update()
      }
    })
    reset.onclick = () => {
      forecastGrades.clear()
      controls.forEach(s => {s.selectedIndex = 0})
      update()
    }
    update()
  }

  function renderCourses(animated = false) {
    const list = $('course-list')
    list.dataset.system = system
    $('course-search').closest('.course-search').hidden = system !== 'US'
    $('china-course-search').closest('.course-search').hidden = system !== 'China'
    const showingMinor = system === 'US' && usView === 'minor'
    const navigation = $('course-navigation')
    for (const button of navigation.querySelectorAll('[data-system="China"], [data-usview]')) {
      const active = system === 'China' ? button.dataset.system === system && Boolean(button.dataset.cnGuide) === chinaGuide && Boolean(button.dataset.cnForecast) === chinaForecast : button.dataset.usview === usView
      if (active) button.setAttribute('aria-current', 'page')
      else button.removeAttribute('aria-current')
    }
    const activeView = navigation.querySelector('[aria-current="page"]')
    $('courses-title').textContent = activeView.querySelector('.full-nav-label')?.textContent || activeView.textContent
    $('ge-catalog-open').hidden = system !== 'US' || usView !== 'planned'
    $('cg-cn-mobile').hidden = system !== 'China'
    for(const b of $('cg-cn-mobile').querySelectorAll('button')) b.setAttribute('aria-selected', String(Boolean(b.dataset.cnGuide)===chinaGuide && Boolean(b.dataset.cnForecast)===chinaForecast))
    if(system === 'China' ? chinaGuide : usView === 'guide'){
      $('china-search-wrap').hidden = true
      $('us-search-wrap').hidden = true
      $('course-search-results').hidden = true
      $('course-feedback').textContent = ''
      list.hidden = false
      window.renderCourseGuide(list,system === 'China')
      return
    }
    if (system === 'China' ? chinaForecast : usView === 'forecast') {
      $('us-search-wrap').hidden = true
      $('course-search-results').hidden = true
      $('course-feedback').textContent = ''
      list.hidden = false
      $('china-search-wrap').hidden = true
      renderForecast(list)
      if (animated) enter(list, 6)
      return
    }
    if (showingMinor) {
      renderMinorCatalog(list)
      filterCourses()
      if (animated) enter(list.hidden ? $('course-search-results') : list, 6)
      return
    }
    if (system === 'US' && usView === 'registered') {
      renderRegistration()
    } else {
      const content = catalogTemplate(system).content.cloneNode(true)
      for (const details of content.querySelectorAll('[data-group]')) {
        details.open = courseDisclosure[system].has(details.dataset.group)
      }
      list.replaceChildren(content)
    }
    list.querySelectorAll('.course-main strong, .course-name').forEach(el => {
      if (el.textContent.includes('习近平')) el.classList.add('is-allow-wrap')
    })
    filterCourses()
    if (animated) {
      const surface = list.hidden ? $('course-search-results') :
        list.querySelector('.registration-list') || (phoneLayout.matches && list.firstElementChild) || list
      if (!surface.hidden) enter(surface, 6)
    }
  }


  function registrationData() {
    if (!data.registrations) {
      data.registrations = { '0-秋季': plan.US.filter(c => data.US.records[c.id]?.status === 1).map(c => c.id) }
    }
    return data.registrations
  }

  function registrationCourse(id, term) {
    const course = findCourse('US', id)
    if (!course) return undefined
    const record = getRecord(data, 'US', id, term)
    const pairPart = course.geGroup && GPAwayGE.find(course.slotId ? course.code : record.courseCode)
    const credits = pairPart?.pair ? pairPart.credits :
      course.fixedCredits ? course.credits : record.courseCredits ?? course.credits
    return { ...course, ...record, credits, statusText: Core.statuses[record.status] }
  }

  function pendingElectives(slotId) {
    return [...selectedElectives].filter(([id]) => id === slotId || electiveComponent(id)?.slotId === slotId)
  }

  function minorCatalogMarkup() {
    const cards = (plans, campus) => plans.map((plan, index) => {
      const units = campus === 'kean' && plan.credits != null ? plan.credits + ' 学分' : plan.credits
      return `<button type="button" class="ge-entry cg-tile" data-campus="${campus}" data-minor-index="${index}">
        <strong>${escape(plan.name)}</strong>
        <span class="ge-course-meta">${escape(units || '总学分未公布')}</span>
      </button>`
    }).join('')
    return `
      <div class="minor-campuses">
        <section class="cg"><h3>温州肯恩大学辅修</h3>
          <div class="ge-grid">${cards(minorPlans, 'wku')}</div>
        </section>
        <section class="cg"><h3>美国肯恩大学辅修</h3>
          <div class="ge-grid">${cards(keanMinors, 'kean')}</div>
        </section>
      </div>
    `
  }

  function renderMinorCatalog(list) {
    list.innerHTML = `${minorCatalogMarkup()}
      <div class="minor-credit-heading" hidden>
        <button type="button" class="button">返回辅修列表</button><h3></h3>
      </div>
      <div id="minor-requirements" hidden></div>
      <div id="kean-requirements" hidden></div>`
    const catalog = list.querySelector('.minor-campuses')
    const heading = list.querySelector('.minor-credit-heading')
    const back = heading.querySelector('button')
    function showMinor(button, interactive) {
      const kean = button.dataset.campus === 'kean'
      const minor = (kean ? keanMinors : minorPlans)[button.dataset.minorIndex]
      selectedMinor = kean ? '' : minor.source
      catalog.hidden = true
      heading.hidden = false
      heading.querySelector('h3').textContent = minor.name
      if (kean) renderKeanMinor(minor, $('kean-requirements'))
      else renderMinorRequirements(interactive)
      if (interactive) {
        enter(kean ? $('kean-requirements') : $('minor-requirements'), 0)
        back.focus({ preventScroll: true })
        heading.scrollIntoView({ block: 'start' })
      }
      back.onclick = () => {
        selectedMinor = ''
        for (const output of [$('minor-requirements'), $('kean-requirements')]) {
          output.hidden = true
          output.replaceChildren()
        }
        heading.hidden = true
        catalog.hidden = false
        enter(catalog)
        button.focus()
      }
    }
    catalog.onclick = event => {
      const button = event.target.closest('[data-minor-index]')
      if (button) showMinor(button, true)
    }
    const index = minorPlans.findIndex(plan => plan.source === selectedMinor)
    if (index >= 0) showMinor(catalog.querySelectorAll('[data-campus="wku"]')[index], false)
  }

  function renderKeanMinor(minor, output) {
    output.hidden = false
    const credits = value => value == null ? '' : value + ' 学分'
    const statuses = new Map()
    for (const { course } of courseSearchIndex()) {
      const { code } = courseIdentity(course, course)
      if (code && course.status) statuses.set(courseKey(code), course.status)
    }
    const row = ([code, title, units, note, prerequisite]) => {
      if (!code && !units) return `<div class="minor-rule">${escape(title)}${note ? ' · ' + escape(note) : ''}</div>`
      const status = isKeanCourse(code) ? statuses.get(courseKey(code)) || 0 : null
      const meta = [code, credits(units)].filter(Boolean).join(' · ')
      return `<div class="course-button minor-course">
        <div><span class="course-title">${escape(title)}</span>
          ${meta ? `<span class="course-meta">${escape(meta)}</span>` : ''}
          ${prerequisite ? `<span class="course-meta">先修条件：${escape(prerequisite)}</span>` : ''}
          ${note ? `<span class="course-meta">${escape(note)}</span>` : ''}
        </div>
        ${status == null ? '' : `<div class="course-actions"><span class="badge${statusClass(status)}">${escape(Core.statuses[status])}</span></div>`}
      </div>`
    }
    function requirementBlocks(rows, title, rule) {
      const connector = r => !r[0] && ['或', '且'].includes(r[1])
      if (!rows.some(connector)) return rows.map(row).join('')
      if (!title.includes('必修') && !rule.includes('每组各选')) {
        return rows.filter(r => !connector(r)).map(row).join('')
      }
      const blocks = []
      for (let i = 0; i < rows.length; i++) {
        if (connector(rows[i]) || rows[i][1] === '从后续指定清单选1门') continue
        const courses = [rows[i]]
        while (rows[i+2] && connector(rows[i+1]) && rows[i+1][1] === '或') {
          courses.push(rows[i+2])
          i += 2
        }
        if (courses.length === 1 && blocks.at(-1)?.fixed) blocks.at(-1).courses.push(...courses)
        else blocks.push({ courses, fixed: courses.length === 1 })
      }
      return blocks.map(({courses, fixed}, i) => {
        const topic = { 'ID 1400': '入门课程', 'CPS 2800': '核心课程', 'CPS 3830': '机器学习' }[courses[0][0]]
        const label = fixed ? (courses.length > 1 ? '全部必修' : '必修') : courses.length + ' 选 1'
        return `<section class="minor-block"><h4>${topic || '第 ' + (i+1) + ' 组'}<span>${label}</span></h4>
          <div>${courses.map(row).join('')}</div></section>`
      }).join('')
    }
    const group = ({ title, credits: units, rule, rows }) => {
      const fixed = !rule && rows.length && rows.every(([code,, value]) => isKeanCourse(code) && Number.isFinite(value)) &&
        rows.reduce((total, row) => total + row[2], 0) === units
      const label = [title, fixed ? rows.length + ' 门' : '', credits(units)].filter(Boolean).join(' · ')
      const heading = `<span>${escape(label)}${rule ? `<small class="minor-note">${escape(rule)}</small>` : ''}</span>`
      if (!rows.length) return `<section class="card registration-header">${heading}</section>`
      return `<details class="card minor-group" open>
        <summary>${heading}<span class="disclosure-control">${disclosureLabel}</span></summary>
        <div class="registration-list">${requirementBlocks(rows, title, rule)}</div>
      </details>`
    }
    output.innerHTML = `
      <section class="card registration-header minor-overview">
        <div class="minor-credit-heading">
          <div class="minor-credit-title"><h3>学分要求</h3><strong>${escape(credits(minor.credits) || '总学分未公布')}</strong></div>
          ${minor.document
            ? `<a class="doc-download-pill" href="/docs/${escape(minor.document)}" download target="_blank" rel="noopener">下载官方PDF</a>`
            : `<a class="doc-download-pill" href="${escape(minor.officialUrl)}" target="_blank" rel="noopener">前往官网查看</a>` }
        </div>
        <p class="course-meta minor-credit-note">${escape(minor.english)}</p>
        <p class="course-meta minor-credit-note">最低成绩要求 ${escape(minor.grade)}</p>
        <p class="course-meta minor-credit-note">${escape(minor.note)}</p>
        <p class="course-meta minor-credit-note">校级通则：通常至少 15 学分，其中至少 6 学分为 3000–4000 级。转入学分通常不超过总学分的一半，辅修不得与主修同专业。</p>
      </section>
      <div class="minor-groups">${minor.groups.map(group).join('')}</div>`
    enter(output)
  }

  function renderMinorRequirements(animated = false) {
    const container = $('minor-requirements')
    const minor = minorPlans.find(item => item.source === selectedMinor)
    container.hidden = !minor
    if (!minor) {
      container.replaceChildren()
      return
    }
    const majorCourses = new Map(courseViews(data, 'US').map(course => [course.id, course]))
    const renderMinorCourseRows = (group, rows) => rows.length ? `<div class="registration-list">${rows.map(([code, title, credits, note]) => {
      const major = majorCourses.get(code)
      const course = major || plan.minorCourses.get(code) || { id: code, code, system: 'US' }
      const record = getRecord(data, 'US', code)
      const displayedCredits = course.fixedCredits ? course.credits : record.courseCredits ?? credits ?? course.credits
      const badge = statusClass(record.status)
      const outcome = Core.courseResult(record,parseRules(data.US.rules),{...course,minimum:minor.minimum})
      const statusText = outcome.needsRetake ? '重修' : record.status === 2 && !outcome.requirementMet ? '未满足' : Core.statuses[record.status]
      return `<div class="course-button minor-course">
        <div>${courseSummary({ ...course, ...record, name: title, credits: displayedCredits })}
          ${major ? '<span class="course-credit-note minor-plan-note">包含在四年计划里</span>' : ''}
          ${group.choice && record.status === 0 ? '<span class="course-credit-note minor-plan-note">待选择</span>' : ''}
          ${!course.minorElective && !Number.isFinite(displayedCredits) ? '<span class="course-credit-note minor-plan-note">学分待核对</span>' : ''}
          ${note ? `<span class="course-meta">${escape(note)}</span>` : ''}
        </div>
        <div class="course-actions">
          <span class="badge ${badge}">${statusText}</span>
        </div>
      </div>`
    }).join('')}</div>` : ''

    const groupRows = g => {
      let visibleSlots = g.slots || 0
      if (g.maxSlots) {
        const lastFilled = g.slotIds.findLastIndex(id => {
          const record = data.US.records[id]
          return record?.courseName || record?.courseCode || record?.grade || record?.score
        })
        visibleSlots = Math.max(visibleSlots, lastFilled + 2)
      }
      const ids = g.slotIds.filter((id, index) => index < visibleSlots || Object.hasOwn(data.US.records, id))
      return [...(g.courses || []), ...ids.map(id => [id, '待选择'])]
    }

    const blocks = []
    for (let i = 0; i < minor.groups.length; i++) {
      const group = minor.groups[i]
      const rows = groupRows(group)
      if (!rows.length && i + 1 < minor.groups.length && minor.groups[i + 1].choice) {
        const subs = []
        while (i + 1 < minor.groups.length && minor.groups[i + 1].choice) {
          i++
          const sub = minor.groups[i]
          subs.push(`<details class="minor-subgroup" open>
            <summary><span>${escape(sub.title)}${sub.note ? `<small class="minor-note">${escape(sub.note)}</small>` : ''}</span><span class="disclosure-control">${disclosureLabel}</span></summary>
            ${renderMinorCourseRows(sub, groupRows(sub))}
          </details>`)
        }
        blocks.push(`<details class="card minor-group" open>
          <summary><span>${escape(group.title)}${group.note ? `<small class="minor-note">${escape(group.note)}</small>` : ''}</span><span class="disclosure-control">${disclosureLabel}</span></summary>
          <div class="minor-subgroups">${subs.join('')}</div>
        </details>`)
      } else {
        blocks.push(`<details class="card minor-group"${group.reference ? '' : ' open'}>
          <summary><span>${escape(group.title)}${group.note ? `<small class="minor-note">${escape(group.note)}</small>` : ''}</span><span class="disclosure-control">${disclosureLabel}</span></summary>
          ${renderMinorCourseRows(group, rows)}
        </details>`)
      }
    }

    container.innerHTML = `
      <section class="card registration-header minor-overview">
        <div class="minor-credit-heading">
          <div class="minor-credit-title"><h3>学分要求</h3><strong>${escape(minor.credits || '总学分未注明')}</strong></div>
          <a href="./docs/${escape(minor.document)}" download="${escape(minor.document)}" target="_blank" rel="noopener" class="doc-download-pill">下载官方PDF</a>
        </div>
        ${minor.minimum ? `<p class="course-meta minor-credit-note">最低成绩要求 ${escape(minor.minimum)}${minor.letterGrade ? '（等级制）' : ''}</p>` : ''}
        ${minor.creditNote ? `<p class="course-meta minor-credit-note">${escape(minor.creditNote)}</p>` : ''}
      </section>
      <div class="minor-groups">${blocks.join('')}</div>
    `
    if (animated) enter(container)
  }
  function registrationTermLabel(key) {
    if (!key) return '暂未设置'
    const [year, season] = key.split('-')
    return plan.years[Number(year)] + ' · ' + season + '学期'
  }

  function termPicker(id, label, selected, optional = false) {
    const options = plan.years.map((year, index) => `
      <details class="registration-year">
        <summary><span>${escape(year)}</span><span class="disclosure-control">${disclosureLabel}</span></summary>
        <div class="registration-seasons">${registrationSeasonGroups.map(({ name, seasons }) => `
          <div class="registration-season-group" role="group" aria-label="${name}">
            <p class="registration-season-heading">${name}</p>
            ${seasons.map(season => {
              const value = index + '-' + season
              return `<button type="button" data-term-choice="${value}" aria-pressed="${value === selected}">${season}学期</button>`
            }).join('')}
          </div>`).join('')}</div>
      </details>`).join('')
    return `<div class="registration-term-field">
      <label for="${id}">${label}</label>
      <button id="${id}" class="term-picker-trigger" type="button" popovertarget="${id}-menu">
        <span>${escape(registrationTermLabel(selected))}</span><span class="picker-action" aria-hidden="true">选择</span>
      </button>
      <div id="${id}-menu" class="term-picker-menu" popover aria-label="${label}">
        ${optional ? `<div class="registration-season-group"><button type="button" data-term-choice="" aria-pressed="${!selected}">暂未设置</button></div>` : ''}
        ${options}
      </div>
    </div>`
  }

  function renderRegistration() {
    const list = $('course-list')
    const ids = registrationData()[registrationTerm] || []
    const rows = ids.map(id => registrationCourse(id, registrationTerm)).filter(Boolean)
    const season = registrationTerm.split('-')[1]
    const cap = termCaps[season]
    const credits = rows.reduce((total, course) => total + (course.credits ?? 0), 0)
    const extraFee = Math.max(0, credits - cap) * 2030
    list.innerHTML = `
      <section class="card registration-panel">
        <header class="registration-header">
          <div class="registration-toolbar">
            ${termPicker('registration-term', '注册学期', registrationTerm)}
            <button class="button primary" id="add-registration">＋ 添加注册课程</button>
          </div>
          <div class="registration-stats">
            <span>学分上限 <strong>${cap}</strong></span>
            <span>本学期已注册学分 <strong>${credits}</strong></span>
            ${extraFee ? `<span>需要额外缴纳的费用 <strong>${extraFee.toLocaleString('zh-CN')} 元</strong></span>` : ''}
          </div>
        </header>
        <div class="registration-list">${rows.map(course => courseRow(course)).join('') || '<p class="registration-empty">本学期暂无注册课程。</p>'}</div>
      </section>`
  }
  document.addEventListener('click', event => {
    const b=event.target.closest('button'); if(!b)return
    if ('termChoice' in b.dataset) {
      const menu = b.closest('.term-picker-menu')
      const value = b.dataset.termChoice
      menu.hidePopover()
      if (menu.id === 'current-term-menu') {
        try {
          updateData(next => { next.currentTerm = value || null })
          if (value) registrationTerm = value
          announce('当前学期已保存')
        } catch (error) {
          announce(error.message)
        }
        render()
        window.__gpawaySafeFocus?.($('current-term'), { preventScroll: true })
      } else {
        registrationTerm = value
        renderCourses(true)
        window.__gpawaySafeFocus?.($('registration-term'), { preventScroll: true })
      }
    }
    if (b.dataset.usview && (page !== 'courses' || usView !== b.dataset.usview || system !== 'US')) {
      system = 'US'
      if (b.dataset.usview === 'minor' && usView !== 'minor') selectedMinor = ''
      usView = b.dataset.usview
      if (usView === 'planned') courseDisclosure.US = new Set(defaultGroups.US)
      if (page !== 'courses') openPage('courses')
      else {
        renderCourses(true)
        window.scrollTo(0, 0)
      }
    }
    if (b.dataset.retake) openRetake(b.dataset.retake)
    if (b.dataset.cancelRetry && system === 'China') {
      const id = b.dataset.cancelRetry
      const last = Retakes.latest(data.China.records[id])
      if (!last || Retakes.graded(last)) return
      updateData(next => next.China.records[id].retakes.pop())
      renderCourses(true)
      announce('已取消重修')
    }
    if (b.dataset.unregister) {
      const course = registrationCourse(b.dataset.unregister, registrationTerm)
      if (!course || !registrationData()[registrationTerm]?.includes(course.id)) return
      if (course.retakes?.length && Retakes.latest(course).term !== registrationTerm) {
        announce('请先移除后续学期的重修记录')
        return
      }
      $('remove-dialog').querySelector('.muted').textContent = course.retakeTerm
        ? '移除本次重修及其成绩后，将恢复上一次成绩。'
        : '要从当前学期移除这门课程吗？若没有其他学期的注册记录，已录入的成绩也会一并清除。'
      pendingRemoval = { term: registrationTerm, id: course.id }
      $('remove-course-summary').innerHTML = courseSummary(course)
      $('remove-confirmation').value = ''
      $('remove-word').textContent = ''
      $('remove-verification').hidden = true
      $('remove-submit').textContent = '确认删除'
      $('remove-submit').disabled = false
      message('remove-error', '')
      openDialog($('remove-dialog'))
    }
    if (b.dataset.registrationSource) renderRegistrationOptions(b.dataset.registrationSource, true)
    if (b.dataset.geSelect) {
      const slotId = b.dataset.geSelect
      const slot = findCourse('US', slotId)
      if (!slot?.minorElective && !slot?.geGroup && !slot?.alternatives?.length) return
      const members = electiveMembers(data, slotId).map(member => member.course)
      const pending = pendingElectives(slotId).map(([, choice]) => choice)
      const pair = members[0]?.pair || pending.find(choice => choice.pair)?.pair
      const selected = new Set(pair ? [...members, ...pending].map(course => course.code) : [])
      GPAwayGE.openPicker(slot.geGroup, {
        currentCode: selectedElectives.get(slotId)?.code || registrationCourse(slotId).courseCode,
        pair, selected, title: slot.minorElective ? "选择辅修课程" : slot.name, requirement: slot.requirement,
        alternatives: slot.choices || slot.alternatives?.map(code => ({
          code, title: alternativeTitle(code), credits: slot.credits
        }))
      }, b, choice => {
        const id = choice.pair ? slotId + '::' + choice.code : slotId
        validateElective(data, id, choice)
        if (choice.pair && selectedElectives.has(slotId)) {
          selectedElectives.delete(slotId)
          selectedRegistrations.delete(slotId)
        }
        selectedElectives.set(id, choice)
        selectedRegistrations.add(id)
        syncRegistrationSelection()
        message('registration-error', '')
      })
    }
    if (b.dataset.geClear) {
      for (const [id] of pendingElectives(b.dataset.geClear)) {
        selectedElectives.delete(id)
        selectedRegistrations.delete(id)
      }
      syncRegistrationSelection()
    }
    if (b.id === 'add-registration') {
      selectedRegistrations.clear()
      selectedElectives.clear()
      GPAwayGE.resetPicker()
      renderRegistrationOptions('plan')
      const picker = $('registration-dialog')
      const prioritizeVisible = phoneLayout.matches && !reducedMotion.matches
      picker.toggleAttribute('data-first-screen', prioritizeVisible)
      const animation = openDialog(picker)
      if (prioritizeVisible && animation) animation.finished.then(showFullPicker, showFullPicker)
      else showFullPicker()
    }
  })

  function mountAllCourses(list) {
    const search = list.querySelector('[data-all-search]')
    const results = list.querySelector('[data-all-results]')
    const planned = new Map(plan.US.filter(c => c.code && !c.geGroup && !c.alternatives?.length)
      .map(c => [courseKey(c.code), c.id]))
    const registered = new Set(Object.values(registrationData()).flat().flatMap(id => {
      const c = registrationCourse(id)
      return [id, courseKey(c?.courseCode || c?.code || id)]
    }))
    const normalize = s => s.toLowerCase().replace(/\s/g, '')
    const entries = minorCatalog.map(c => ({
      ...c, id: planned.get(courseKey(c.code)) || c.code,
      key: normalize([c.code, c.title, c.en, c.alias].join(' '))
    }))
    let matches, cursor
    function append() {
      const batch = matches.slice(cursor, cursor + 60)
      cursor += batch.length
      results.querySelector('[data-more]')?.remove()
      results.insertAdjacentHTML('beforeend', batch.map(c => {
        const taken = registered.has(c.id) || registered.has(courseKey(c.code))
        return `<label class="ge-entry ge-choice">
          <input type="checkbox" name="registration-course" value="${escape(c.id)}" ${taken ? 'disabled' : ''}>
          <span class="ge-choice-copy"><strong>${escape(c.title)}</strong>
          <span class="ge-course-meta"><span class="course-code-block">${escape(c.code)}</span>
          ${Number.isFinite(c.credits) ? c.credits + ' 学分' : ''}${taken ? ' · 已注册' : ''}</span></span></label>`
      }).join(''))
      if (cursor < matches.length) results.insertAdjacentHTML('beforeend', '<button type="button" class="button secondary" data-more>加载更多</button>')
      syncRegistrationSelection()
    }
    function filter() {
      const query = normalize(search.value)
      matches = entries.filter(c => c.key.includes(query))
      cursor = 0
      results.innerHTML = matches.length ? '' : '<p>未找到匹配课程</p>'
      append()
      enter(results, 0)
    }
    search.addEventListener('input', filter)
    search.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault() })
    results.onclick = e => { if (e.target.closest('[data-more]')) append() }
    filter()
  }

  function registrationTemplate(source) {
    if (registrationTemplates.has(source)) return registrationTemplates.get(source)
    const registered = new Set(Object.values(registrationData()).flat())
    const optionsFor = ids => [...new Set(ids)].map(id => registrationCourse(id))
      .filter(course => {
        if (!course) return false
        const members = course.geGroup ? electiveMembers(data, course.id) : []
        if (members.length) return members.length < members[0].course.pair.courses.length
        return !registered.has(course.id)
      })
      .map(course => course.minorElective || course.geGroup || course.alternatives?.length ? `<div class="registration-option registration-elective">
        <button type="button" class="registration-elective-choice" data-ge-select="${escape(course.id)}" aria-haspopup="dialog">
          <span class="registration-elective-mark" aria-hidden="true"></span>
          <span data-elective-summary>${courseSummary(course, false, true)}</span><span class="link-meta" data-elective-action>选择</span>
        </button>
        <button type="button" class="button secondary" data-ge-clear="${escape(course.id)}" hidden>取消选择</button>
      </div>` : `<label class="registration-option">
        <input type="checkbox" name="registration-course" value="${escape(course.id)}">
        ${courseSummary(course, false, true)}
      </label>`).join('')
    let groups
    if (source === 'all') {
      groups = '<input type="search" data-all-search placeholder="搜索课程名称或课号" aria-label="搜索全部课程"><div data-all-results></div>'
    } else if (source === 'minor') {
      groups = minorCatalogMarkup()
    } else if (source.startsWith('minor:')) {
      const [, campus, index] = source.split(':')
      const kean = campus === 'kean'
      const minor = (kean ? keanMinors : minorPlans)[index]
      const ids = kean
        ? minor.groups.flatMap(group => group.rows.map(row => row[0]).filter(isKeanCourse))
        : minor.groups.filter(group => !group.reference)
          .flatMap(group => [...(group.courses || []).map(([id]) => id), ...group.slotIds.slice(0, Math.max(group.slots || 0, group.slotIds.findLastIndex(id => registered.has(id)) + 2))])
      groups = `<div class="minor-credit-heading">
        <button type="button" class="button secondary" data-minor-back>返回辅修列表</button>
        <h3>${escape(minor.name)}</h3></div>
        <section class="registration-option-group">
          ${optionsFor(ids) || '<p class="registration-empty">暂无可添加的课程。</p>'}
        </section>`
    } else {
      groups = plan.semesters.map(term => {
        const options = optionsFor(plan.US.filter(course => course.term === term.index).map(course => course.id))
        return options ? `<section class="registration-option-group"><h3>${escape(termLabel(term))}</h3>${options}</section>` : ''
      }).join('')
    }
    const template = document.createElement('template')
    template.innerHTML = groups || '<p>暂无可添加的计划课程。</p>'
    if (source === 'plan') {
      // Thirteen 48px rows cover the scroll area of even the tallest phone picker.
      let rows = 0
      for (const group of template.content.querySelectorAll('section')) {
        if (rows >= 13) group.dataset.laterTerm = ''
        rows += group.querySelectorAll('input').length
      }
    }
    registrationTemplates.set(source, template)
    return template
  }

  function renderRegistrationOptions(source, animated = false) {
    const template = registrationTemplate(source)
    for (const button of $('registration-form').querySelectorAll('[data-registration-source]')) {
      const active = button.dataset.registrationSource === source.split(':')[0]
      button.classList.toggle('primary', active)
      button.classList.toggle('secondary', !active)
      button.setAttribute('aria-pressed', String(active))
    }
    const list = $('registration-options')
    if (mountedRegistrationTemplate === template && animated) return
    if (mountedRegistrationTemplate !== template) {
      list.replaceChildren(template.content.cloneNode(true))
      mountedRegistrationTemplate = template
      if (source === 'all') mountAllCourses(list)
    }
    list.scrollTop = 0
    syncRegistrationSelection()
    message('registration-error', '')
    if (animated) enter(list, 0)
  }
  $('registration-options').addEventListener('click', event => {
    const card = event.target.closest('[data-minor-index]')
    if (card) {
      renderRegistrationOptions('minor:' + card.dataset.campus + ':' + card.dataset.minorIndex, true)
      $('registration-options').querySelector('[data-minor-back]').focus()
    } else if (event.target.closest('[data-minor-back]')) {
      renderRegistrationOptions('minor', true)
    }
  })

  function showFullPicker() {
    $('registration-dialog').removeAttribute('data-first-screen')
  }
  $('registration-options').addEventListener('scroll', showFullPicker, { passive: true })
  $('registration-dialog').addEventListener('keydown', showFullPicker)

  function syncRegistrationSelection() {
    for (const option of $('registration-options').querySelectorAll('input[name="registration-course"]')) {
      const checked = selectedRegistrations.has(option.value)
      if (option.checked !== checked) option.checked = checked
    }
    for (const button of $('registration-options').querySelectorAll('[data-ge-select]')) {
      const id = button.dataset.geSelect
      const pending = pendingElectives(id)
      const members = electiveMembers(data, id)
      const pair = members[0]?.course.pair || pending[0]?.[1].pair
      const row = button.closest('.registration-elective')
      row.toggleAttribute('data-selected', pending.length > 0)
      const base = registrationCourse(id)
      const codes = [...members.map(({ course }) => course.code), ...pending.map(([, course]) => course.code)]
      const selectedCredits = pending.reduce((total, [, course]) => total + course.credits, 0)
      const summary = pair ? {
        ...base, courseName: pair.title, courseCodes: codes,
        credits: pending.length ? selectedCredits : base.credits
      } : pending.length ? {
        ...base, credits: pending[0][1].credits ?? base.credits, courseName: pending[0][1].title, courseCode: pending[0][1].code
      } : base
      row.querySelector('[data-elective-summary]').innerHTML = courseSummary(summary, false, true)
      button.disabled = !!pair && codes.length >= pair.courses.length
      button.querySelector('[data-elective-action]').textContent = pair && codes.length ?
        (button.disabled ? '已选齐' : '选择另一门') : pending.length ? '更改' : '选择'
      row.querySelector('[data-ge-clear]').hidden = pending.length === 0
    }
    const count = selectedRegistrations.size
    $('registration-count').textContent = count ? `已选 ${count} 门` : ''
    $('registration-submit').disabled = !count
  }

  $('registration-options').addEventListener('change', event => {
    const input = event.target
    if (input.name !== 'registration-course') return
    if (input.checked) selectedRegistrations.add(input.value)
    else selectedRegistrations.delete(input.value)
    syncRegistrationSelection()
    message('registration-error', '')
  })
  $('remove-confirmation').addEventListener('input', () => {
    $('remove-submit').disabled = $('remove-confirmation').value.trim().toLowerCase() !== pendingRemoval?.word
  })
  $('remove-form').addEventListener('submit', window.gpAction(async event => {
    event.preventDefault()
    const dialog = $('remove-dialog')
    if (!dialog.open || dialog.dataset.closing || !pendingRemoval) return
    if (!pendingRemoval.word) {
      pendingRemoval.word = removalWords[Math.floor(Math.random() * removalWords.length)]
      $('remove-word').textContent = pendingRemoval.word
      $('remove-verification').hidden = false
      $('remove-submit').textContent = '验证并删除'
      $('remove-submit').disabled = true
      enter($('remove-verification'), 4)
      window.__gpawaySafeFocus?.($('remove-confirmation'))
      return
    }
    if ($('remove-confirmation').value.trim().toLowerCase() !== pendingRemoval.word) return
    const { term, id } = pendingRemoval
    const index = registrationData()[term]?.indexOf(id) ?? -1
    if (index < 0) return
    const recordBefore = data.US.records[id]
    const removalMajor = data.major
    const removesLastRegistration = !Object.entries(registrationData()).some(
      ([key, ids]) => key !== term && ids.includes(id)
    )
    try {
      updateData(next => {
        next.registrations[term] = next.registrations[term].filter(courseId => courseId !== id)
        if (Retakes.latest(recordBefore)?.term === term) {
          const record = next.US.records[id]
          record.retakes.pop()
          if (!record.retakes.length) delete record.retakes
        }
        if (recordBefore && removesLastRegistration) {
          const record = next.US.records[id]
          Core.clearCourseGrade(record)
          const course = findCourse('US', id)
          if (course?.geGroup || course?.alternatives?.length) {
            delete record.courseName
            delete record.courseCode
            delete record.courseCredits
          }
        }
      })
    } catch (error) {
      message('remove-error', error.message)
      return
    }
    pendingRemoval = undefined
    await closeDialog(dialog)
    renderCourses(true)
    window.__gpawaySafeFocus?.($('add-registration'))
    function undoRemoval() {
      if (data.major !== removalMajor) return
      if (registrationData()[term]?.includes(id) || (removesLastRegistration && Object.values(registrationData()).some(ids => ids.includes(id)))) {
        announce('课程已在注册列表中')
        return
      }
      try {
        updateData(next => {
          const ids = next.registrations[term] ||= []
          ids.splice(index, 0, id)
          if (recordBefore && removesLastRegistration) next.US.records[id] = { ...recordBefore }
          if (Retakes.latest(recordBefore)?.term === term) {
            const record = next.US.records[id]
            record.retakes = [...Retakes.history(record), Retakes.latest(recordBefore)]
          }
        })
      } catch (error) {
        announce(error.message, undoRemoval)
        return
      }
      render()
      announce('已撤销移除')
    }
    announce('已移除注册课程', undoRemoval)
  }));
  function validateElective(state, id, { code, pair }) {
    const record = getRecord(state, 'US', id)
    const slotId = electiveComponent(id)?.slotId || id
    const normalized = value => normalizeCode(value).replace(/^ECO(?=\d)/, 'ECON')
    if (Core.hasCourseGrade(record) && normalized(record.courseCode) !== normalized(code)) {
      throw new Error('该课程已有成绩，请先处理原成绩。')
    }
    const members = electiveMembers(state, slotId)
    if (members.some(member => member.course.pair !== pair || member.course.code === code)) {
      throw new Error('请选择该系列中尚未注册的另一门课程。')
    }
    const slot = plan.minorCourses.get(id)
    if (slot?.minorElective && !slot.choices.some(choice => choice.code === code)) {
      throw new Error('请选择符合辅修要求的课程。')
    }
    const ids = slot?.minorElective ? new Set([...Object.values(state.registrations || {}).flat(), ...selectedRegistrations]) : []
    for (const other of ids) {
      if (other === id) continue
      const otherCode = selectedElectives.get(other)?.code || state.US.records[other]?.courseCode || other
      if (normalized(otherCode) === normalized(code)) throw new Error('该课程已注册或已选择。')
    }
    const duplicate = plan.US.some(course => {
      if (course.id === slotId) return false
      const existing = selectedElectives.get(course.id)?.code ||
        courseIdentity(course, getRecord(state, 'US', course.id)).code
      return normalized(existing) === normalized(code) ||
        electiveMembers(state, course.id).some(member => normalized(member.course.code) === normalized(code))
    })
    if (duplicate) throw new Error('该课程已在计划中，请选择其他课程。')
  }

  $('registration-form').addEventListener('submit', window.gpAction(async event => {
    event.preventDefault()
    const dialog = $('registration-dialog')
    if (!dialog.open || dialog.dataset.closing || !selectedRegistrations.size) return
    const registered = new Set(Object.values(registrationData()).flat())
    const ids = [...selectedRegistrations].filter(id => !registered.has(id) && registrationCourse(id))
    if (ids.length !== selectedRegistrations.size) {
      for (const id of selectedRegistrations) {
        if (!ids.includes(id)) {
          selectedRegistrations.delete(id)
          selectedElectives.delete(id)
        }
      }
      syncRegistrationSelection()
      message('registration-error', '部分课程已注册或不可用，请核对后再添加。')
      return
    }
    const term = registrationTerm
    try {
      updateData(next => {
        for (const id of ids) {
          const choice = selectedElectives.get(id)
          if (!choice) continue
          validateElective(next, id, choice)
          const component = electiveComponent(id)
          const oldChoice = component && next.US.records[component.slotId]
          if (oldChoice && !registered.has(component.slotId)) {
            delete oldChoice.courseName
            delete oldChoice.courseCode
            delete oldChoice.courseCredits
          }
          next.US.records[id] = {
            ...getRecord(next, 'US', id), courseCode: choice.code, courseName: choice.title,
            ...(plan.minorCourses.get(id)?.minorElective ? { courseCredits: choice.credits } : {})
          }
        }
        const termIds = next.registrations[term] ||= []
        termIds.push(...ids)
      })
    } catch (error) {
      message('registration-error', error.message)
      return
    }
    selectedRegistrations.clear()
    selectedElectives.clear()
    const submit = $('registration-submit')
    submit.disabled = true
    await closeDialog(dialog)
    renderCourses(true)
    window.__gpawaySafeFocus?.($('add-registration'))
    announce(`已添加 ${ids.length} 门注册课程`)
  }));

  let searchIndex
  function courseSearchIndex() {
    if (searchIndex?.data === data && searchIndex.system === system) return searchIndex.entries
    const registered = new Set(Object.values(registrationData()).flat())
    const entries = new Map()
    for (const course of courseViews(data, system)) {
      const identity = courseIdentity(course, course)
      if (identity.name === '待注册' && !identity.code) continue
      if (isPlannedElective(course) && !course.alternatives?.length &&
          !course.courseName && !course.courseCode && !registered.has(course.id)) continue
      if (course.gradeParts) {
        for (const member of electiveMembers(data, course.id)) {
          entries.set(member.id, { course: registrationCourse(member.id), sources: ['注册课程', '计划课程'], editable: true })
        }
        continue
      }
      const sources = system === 'China' ? ['中方课程'] : ['计划课程']
      if (system === 'US' && registered.has(course.id)) sources.unshift('注册课程')
      entries.set(course.id, { course, sources, editable: system === 'China' || registered.has(course.id) ||
        (isPlannedElective(course) && !course.geGroup && !course.alternatives?.length) })
    }
    for (const minor of system === 'US' ? minorPlans : []) {
      for (const group of minor.groups) {
        if (group.reference) continue
        const courses = (group.courses || []).map(([id, name, credits]) => ({ id, name, credits }))
        for (const id of group.slotIds) {
          const record = getRecord(data, 'US', id)
          if (record.courseName || record.courseCode) courses.push({ id })
        }
        for (const item of courses) {
          const key = item.id
          let entry = entries.get(key)
          if (!entry) {
            const base = plan.minorCourses.get(item.id)
            const record = getRecord(data, 'US', item.id)
            const credits = base.fixedCredits ? base.credits : record.courseCredits ?? item.credits ?? base.credits
            entry = { course: { ...base, ...record, credits, statusText: Core.statuses[record.status] },
              sources: registered.has(item.id) ? ['注册课程'] : [] }
            entries.set(key, entry)
          }
          entry.sources.push(minor.name + '辅修')
          entry.minor ||= minor.source
          entry.editable = true
        }
      }
    }
    if (system === 'US') {
      for (const id of registered) {
        if (entries.has(id)) continue
        const course = registrationCourse(id)
        if (course) entries.set(id, { course, sources: ['注册课程'], editable: true })
      }
    }
    const searchable = [...entries.values()].map(entry => {
      const { course } = entry
      const { name, code } = courseIdentity(course, course)
      const english = catalogByCode.get(courseKey(code))?.[2]
      return { ...entry, terms: [name, code, english, course.courseName, ...(course.alternatives || [])].map(normalizeCode) }
    })
    searchIndex = { data, system, entries: searchable }
    return searchable
  }

  function filterCourses() {
    if(system === 'China' ? chinaGuide : usView === 'guide') return
    if (system === 'China' ? chinaForecast : usView === 'forecast') return
    const query = normalizeCode(currentSearch().value)
    const results = $('course-search-results')
    $('course-list').hidden = !!query
    if (!query) {
      results.hidden = true
      $('course-feedback').textContent = ''
      return
    }
    results.hidden = false
    $('course-feedback').textContent = ''
    window.renderCourseGuide(results, system === 'China', currentSearch().value)
  }
  function renderUnlinkedGrades() {
    const rows = Object.entries(data.US.records).filter(([, record]) => record.unlinkedGrade && !Core.hasCourseGrade(record))
    $('unlinked-grades').hidden = !rows.length
    $('unlinked-grade-list').innerHTML = rows.map(([id, record]) => {
      const course = registrationCourse(id)
      const { name, code } = courseIdentity(course, record)
      const saved = record.unlinkedGrade
      const grade = [...new Set([saved.score, saved.letterGrade, saved.grade].filter(Boolean))].join(' / ')
      return `<div class="line-item"><span>${escape(name)} · ${escape(code)} · ${escape(grade)}</span>
        <button type="button" class="button secondary" data-restore-grade="${escape(id)}">恢复成绩</button></div>`
    }).join('')
  }
  $('unlinked-grade-list').addEventListener('click', event => {
    const button = event.target.closest('[data-restore-grade]')
    if (!button) return
    const id = button.dataset.restoreGrade
    try {
      updateData(next => {
        const record = next.US.records[id]
        if (!record?.unlinkedGrade || Core.hasCourseGrade(record)) return
        Object.assign(record, record.unlinkedGrade, { status: 2 })
        delete record.unlinkedGrade
        if (!Object.values(next.registrations || {}).some(ids => ids.includes(id))) record.standaloneGrade = true
      })
    } catch (error) {
      announce(error.message)
      return
    }
    render()
    announce('成绩已恢复')
  })

  function preparePage(target) {
    if (preparedPages.has(target)) return
    if (target === 'home') renderHome()
    else {
      renderUnlinkedGrades()
      const major = Core.getMajor(data.major)
      $('settings-major-name').textContent = major.name
      $('plan-document').href = './docs/' + major.document
      $('plan-document').download = '温州肯恩大学-' + major.name + '四年计划.pdf'
      $('current-term-picker').innerHTML = termPicker('current-term', '美方当前学期', Core.currentTermKey(data), true)
      $('rules-us-state').textContent = data.US.rules.trim() ? '已配置' : '待配置'
      $('rules-china-state').textContent = data.China.rules.trim() ? '已配置' : '待配置'
    }
    preparedPages.add(target)
  }

  function warmPages() {
    if (!window.__gpawayActiveAccount || warmPending) return
    warmPending = true
    const jobs = [
      () => preparePage('home'),
      () => preparePage('settings'),
      () => {
        if (!$('registration-dialog').open && mountedRegistrationTemplate !== registrationTemplate('plan')) {
          renderRegistrationOptions('plan')
        }
      },
      () => catalogTemplate('US'),
      () => registrationTemplate('minor'),
      () => catalogTemplate('China')
    ]
    function runNext() {
      if (!window.__gpawayActiveAccount || !jobs.length) {
        warmPending = false
        return
      }
      jobs.shift()()
      scheduleNext()
    }
    function scheduleNext() {
      if (window.requestIdleCallback) requestIdleCallback(runNext, { timeout: 450 })
      else setTimeout(runNext, 65)
    }
    scheduleNext()
  }

  function render() {
    if (page === 'courses') renderCourses()
    else preparePage(page)
    warmPages()
    window.__gpawayCheckCurrentTerm?.(120)
  }

  function openCourse(key, id, searchMinor, selectedTerm) {
    if (key === 'US' && (usView === 'planned' || usView === 'minor')) return
    const minorSource = searchMinor ?? (key === 'US' && usView === 'minor' ? selectedMinor : '')
    const registeredMinor = key === 'US' && !minorSource && plan.minorCourses.has(id) &&
      !plan.US.some(course => course.id === id) && Object.values(registrationData()).some(ids => ids.includes(id))
    const minor = minorPlans.find(item => item.source === minorSource || (registeredMinor &&
      item.groups.some(group => group.slotIds.includes(id) || group.courses?.some(([code]) => code === id))))
    activeCourse = findCourse(key, id)
    if (!activeCourse) return
    const registered = key === 'US' && Object.values(registrationData()).some(ids => ids.includes(id))
    if ((activeCourse.geGroup || activeCourse.alternatives?.length) && !registered) return
    identityOnly = searchMinor === '' && isPlannedElective(activeCourse) && !registered
    $('edit-course-grades').hidden = identityOnly
    $('edit-status-auto').hidden = key === 'China'
    $('edit-status-manual').hidden = key !== 'China'
    $('edit-score').disabled = identityOnly
    editTerm = key === 'US' && registrationData()[registrationTerm]?.includes(id)
      ? registrationTerm : key === 'US' ? Retakes.history(data.US.records[id]).findLast(Retakes.graded)?.term : undefined
    if (key === 'China') editTerm = selectedTerm || Retakes.latest(data.China.records[id])?.term
    const record = getRecord(data, key, id, editTerm)
    if (record.retakeTerm) $('edit-status-manual').hidden = true
    $('edit-china-status').value = String(record.status)
    const minorEntry = minor?.groups.flatMap(group => group.courses || []).find(([code]) => code === id)
    if (minorEntry) {
      activeCourse = { ...activeCourse, name: minorEntry[1], credits: minorEntry[2] ?? activeCourse.credits }
    }
    const { name, code } = courseIdentity(activeCourse, record)
    const credits = activeCourse.geGroup ? registrationCourse(id).credits :
      activeCourse.fixedCredits ? activeCourse.credits : record.courseCredits ?? activeCourse.credits
    $('edit-course-identity').hidden = Boolean(record.retakeTerm) || !canEditCourseIdentity(activeCourse) || !!activeCourse.geGroup
    $('edit-course-name').value = activeCourse.minorElective && !record.courseName && !record.courseCode ? '' : name
    $('edit-course-code').value = code || ''
    $('edit-course-credits-field').hidden = Boolean(record.retakeTerm) || !canEditCourseIdentity(activeCourse) || isPlannedElective(activeCourse)
    $('edit-course-credits').readOnly = Boolean(activeCourse.fixedCredits)
    $('edit-course-credits').value = canEditCourseIdentity(activeCourse) ? credits ?? '' : ''
    $('edit-system').textContent = minor ? '辅修课程' : systems[key] + '课程'
    $('edit-title').textContent = name + (record.retakeTerm ? ' · 重修' : '')
    $('edit-meta').textContent = [
      code, activeCourse.countsCredits === false ? '非学分课程' : Number.isFinite(credits) ? credits + ' 学分' : ''
    ].filter(Boolean).join(' · ')
    const grades = parseRules(data[key].rules).filter(rule => !rule.range && rule.upperExclusive === null).map(rule => rule.key)
    $('edit-grade').replaceChildren(new Option('暂未录入', ''), ...grades.map(grade => new Option(grade, grade)), new Option('其他成绩', '__custom__'))
    const oldScore = /^\d+(?:\.\d+)?$/.test(record.grade) && Number(record.grade) <= 100
    $('edit-score').value = record.score ?? (oldScore ? record.grade : '')
    gradeMode = record.gradeMode === 'score' || oldScore && record.letterGrade === undefined ? 'score' : 'letter'
    const letter = record.letterGrade ?? (oldScore ? '' : record.grade)
    $('edit-grade').value = letter && !grades.includes(letter) ? '__custom__' : letter
    $('edit-custom-grade').value = letter && !grades.includes(letter) ? letter : ''
    if (gradeMode === 'score') fillGradeFromScore()
    $('edit-requirement').textContent = (minor ? minor.minimum : record.requirement || activeCourse.requirement) || '未设置'
    $('edit-requirement-section').hidden = key === 'China'
    for (const field of ['visits', 'minutes']) {
      $('edit-' + field).value = record[field]
    }
    message('edit-credit-note', courseCreditNote(activeCourse))
    $('policy-fields').hidden = id !== 'policy'
    message('edit-error', '')
    updateCoursePreview()
    openDialog($('course-dialog'))
    window.__gpawaySafeFocus?.($(identityOnly ? 'edit-course-name' : 'edit-score'))
  }

  function courseDraft() {
    const record = getRecord(data, activeCourse.system, activeCourse.id, editTerm)
    if (canEditCourseIdentity(activeCourse) && !activeCourse.geGroup) {
      record.courseName = $('edit-course-name').value.trim()
      record.courseCode = $('edit-course-code').value.trim()
    }
    if (identityOnly) return record
    if (canEditCourseIdentity(activeCourse) && !isPlannedElective(activeCourse)) {
      const credits = activeCourse.fixedCredits ? activeCourse.credits : $('edit-course-credits').valueAsNumber
      if (Number.isFinite(credits)) record.courseCredits = credits
      else delete record.courseCredits
    }
    const letterGrade = $('edit-grade').value === '__custom__' ? $('edit-custom-grade').value.trim() : $('edit-grade').value
    const score = enteredScore()
    const { configured, grade } = scoreConversion(score)
    return {
      ...record,
      status: activeCourse.system === 'China' ? Number($('edit-china-status').value) :
        Core.courseStatus(data, activeCourse.system, activeCourse.id, { score, letterGrade }),
      score,
      letterGrade,
      gradeMode,
      grade: gradeMode === 'score' ? (configured ? score : grade) : letterGrade,
      credit: activeCourse.countsCredits === false ? 2 : 0,
      confirmed: true,
      visits: Number($('edit-visits').value),
      minutes: Number($('edit-minutes').value)
    }
  }

  function scoreConversion(score, key = activeCourse.system, rules = parseRules(data[key].rules)) {
    if (!/^\d+(?:\.\d+)?$/.test(score) || Number(score) > 100) return { grade: '', configured: false }
    const configured = Core.matchGrade(rules, score)
    const usesReference = data[key].rules === Core.referenceRules[key] ||
      key === 'China' && !rules.some(rule => rule.range || rule.upperExclusive !== null)
    const reference = usesReference && Core.matchGrade(referenceScoreRules, String(Math.floor(Number(score) * 10) / 10))
    const rule = configured || reference
    const letters = configured ? rules : referenceScoreRules
    const letter = rule && letters.find(item => /^[A-F][+-]?$/.test(item.key) && item.point === rule.point)
    return { grade: letter ? letter.key : '', configured: !!configured }
  }

  function enteredScore() {
    const field = $('edit-score')
    return field.value !== '' && field.validity.valid ? String(field.valueAsNumber) : ''
  }

  function fillGradeFromScore() {
    const { grade } = scoreConversion(enteredScore())
    $('edit-grade').value = grade
    $('edit-custom-grade').value = ''
  }

  function updateCoursePreview() {
    const field = $('edit-custom-grade-field')
    const appearing = field.hidden && $('edit-grade').value === '__custom__'
    field.hidden = $('edit-grade').value !== '__custom__'
    if (appearing) enter(field, 4)
    const record = courseDraft()
    $('edit-status').value = Core.statuses[record.status]
    const rule = Core.matchGrade(parseRules(data[activeCourse.system].rules), record.grade)
    const point = rule?.point
    $('edit-gpa').textContent = point == null ? '—' : point.toFixed(2)
  }

  function openRules(key) {
    activeRules = key
    $('rules-title').textContent = systems[key] + '绩点规则'
    renderRuleRows(data[key].rules)
    message('rules-error', '')
    window.__gpawayOpenDialog($('rules-dialog'))
  }

  function addRuleRow(grade = '', point = '', credit = '是') {
    const row = document.createElement('div')
    row.className = 'rule-row'
    row.innerHTML = `<label>成绩或分数区间<input class="rule-grade" maxlength="32" placeholder="按学校规定填写" value="${escape(grade)}"></label>
      <label>绩点<input class="rule-point" placeholder="数字或 -" value="${escape(point)}"></label>
      <label>取得学分<select class="rule-credit"><option>是</option><option>否</option></select></label>
      <button type="button" class="remove-rule" aria-label="删除这条规则">删除</button>`
    row.querySelector('select').value = credit
    $('rule-rows').append(row)
  }

  function renderRuleRows(source) {
    $('rule-rows').replaceChildren()
    for (const line of source.split(/\r?\n/).filter(line => line.trim())) {
      const parts = line.split('|').map(part => part.trim())
      addRuleRow(parts[0], parts[1], parts[2])
    }
    if (!$('rule-rows').children.length) addRuleRow()
  }

  function collectRules() {
    return Array.from($('rule-rows').children).filter(row =>
      row.querySelector('.rule-grade').value.trim() || row.querySelector('.rule-point').value.trim()
    ).map(row => [
      row.querySelector('.rule-grade').value.trim(), row.querySelector('.rule-point').value.trim(),
      row.querySelector('.rule-credit').value
    ].join(' | ')).join('\n')
  }

  function resetImport() {
    pendingImport = null
    $('import-source').removeAttribute('aria-busy')
    message('import-preview', '')
    message('import-error', '')
    $('import-submit').textContent = '检查备份'
  }

  function openImport() {
    $('import-form').reset()
    resetImport()
    $('import-submit').disabled = false
    window.__gpawayOpenDialog($('import-dialog'))
  }

  document.addEventListener('click', event => {
    const summary = event.target.closest('summary')
    if (summary) {
      event.preventDefault()
      toggleDetails(summary.parentElement)
      return
    }
    const button = event.target.closest('button')
    if (!button) return
    const action = button.dataset
    if (action.start) startCourses(action.start)
    if (action.page) openPage(action.page)
    if (action.system && (page !== 'courses' || action.system !== system || chinaGuide !== Boolean(action.cnGuide) || chinaForecast !== Boolean(action.cnForecast))) {
      chinaForecast = Boolean(action.cnForecast)
      chinaGuide = Boolean(action.cnGuide)
      if (page === 'courses') rememberGroups()
      system = action.system
      courseDisclosure[system] = new Set(defaultGroups[system])
      if (page !== 'courses') openPage('courses')
      else {
        renderCourses(true)
        window.scrollTo(0, 0)
      }
    }
    if (action.course) openCourse(action.curriculum, action.course, action.searchMinor, action.attempt)
    if (action.rules) openRules(action.rules)
    if ('close' in action) closeDialog(button.closest('dialog'))
  })

  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('cancel', event => {
      event.preventDefault()
      if (dialog.id === 'onboarding-dialog') return
      if (dialog.id === 'registration-dialog' && GPAwayGE.back()) return
      closeDialog(dialog)
    })
  }
  for (const id of ['course-search', 'china-course-search']) {
    $(id).addEventListener('input', () => filterCourses())
  }
  $('add-rule').addEventListener('click', () => {
    addRuleRow()
    const row = $('rule-rows').lastElementChild
    enter(row)
    window.__gpawaySafeFocus?.(row.querySelector('input'))
  })
  $('rule-rows').addEventListener('click', event => {
    if (event.target.closest('.remove-rule')) {
      event.target.closest('.rule-row').remove()
    }
  })


  $('course-form').addEventListener('input', event => {
    if (event.target.id === 'edit-course-code') {
      const key = courseKey(event.target.value)
      const [, credits] = catalogByCode.get(key) || []
      const [, minorCredits] = minorCourseByCode.get(key) || []
      const courses = activeCourse.system === 'China' ? plan.China : plan.US
      const planned = key && courses.find(course => courseKey(course.code) === key)
      const courseName = activeCourse.system === 'China' ? planned?.name : officialCourseTitle(key)
      const courseCredits = credits ?? minorCredits ?? planned?.credits
      if (courseName) $('edit-course-name').value = courseName
      if (!activeCourse.fixedCredits && Number.isFinite(courseCredits)) $('edit-course-credits').value = courseCredits
    }
    if (event.target.id === 'edit-score') {
      gradeMode = 'score'
      fillGradeFromScore()
    }
    if (['edit-grade', 'edit-custom-grade'].includes(event.target.id)) gradeMode = 'letter'
    if (activeCourse.system === 'China' && ['edit-score', 'edit-grade', 'edit-custom-grade'].includes(event.target.id) &&
        Core.hasCourseGrade(courseDraft())) {
      $('edit-china-status').value = '2'
    }
    updateCoursePreview()
  })
  $('course-form').addEventListener('submit', window.gpAction(async event => {
    event.preventDefault()
    if ($('course-dialog').dataset.closing) return
    const record = courseDraft()
    if (activeCourse.id === 'policy' && record.status === 2 && (record.visits < 12 || record.minutes < 1350)) {
      message('edit-error','形势与政策需完成 12 次、累计 1350 分钟')
      return
    }
    if (record.status === 3) record.status = 1
    if (record.retakeTerm && !courseCreditNote(activeCourse) && record.grade && Core.matchGrade(parseRules(data[activeCourse.system].rules), record.grade)?.point == null) {
      message('edit-error','请选择可计入绩点的重修成绩，或留空以保留原绩点')
      return
    }
    const { id, system: key } = activeCourse
    if (key === 'US' && !identityOnly) {
      delete record.unlinkedGrade
      delete record.standaloneGrade
      if (Core.hasCourseGrade(record) && !Object.values(registrationData()).some(ids => ids.includes(id))) {
        record.standaloneGrade = true
      }
    }
    const wasComplete = getRecord(data, key, id, editTerm).status === 2
    try {
      updateData(next => {
        Retakes.save(next,id,editTerm,record,key)
      })
    } catch (error) {
      message('edit-error', error.message)
      return
    }
    await closeDialog($('course-dialog'))
    rememberGroups()
    if (page === 'courses') renderCourses(true)
    else render()
    const visibleList = currentSearch().value.trim() ? $('course-search-results') : $('course-list')
    Array.from(visibleList.querySelectorAll('button[data-course]')).find(button => button.dataset.course === id)?.focus()
    const completed = !wasComplete && getRecord(data, key, id, editTerm).status === 2
    if (completed) celebrateCourseCompletion()
    announce(completed ? '课程已修，记录已保存' : '课程记录已保存')
  }));

  $('rules-form').addEventListener('submit', window.gpAction(async event => {
    event.preventDefault()
    if ($('rules-dialog').dataset.closing) return
    const source = collectRules()
    try {
      parseRules(source)
      updateData(next => { next[activeRules].rules = source })
    } catch (error) {
      message('rules-error', error.message)
      return
    }
    await closeDialog($('rules-dialog'))
    render()
    announce('绩点规则已保存')
  }));

  $('export').addEventListener('click', () => {
    const backup = JSON.stringify(data, null, 2) + '\n'
    $('export-source').value = backup
    $('download-backup').href = 'data:application/json;charset=utf-8,' + encodeURIComponent(backup)
    $('copy-backup').textContent = '复制文本'
    $('export-message').textContent = '下载文件，或把完整文本保存到你选择的位置。'
    window.__gpawayOpenDialog($('export-dialog'))
  })

  $('copy-backup').addEventListener('click', window.gpAction(async () => {
    try {
      await navigator.clipboard.writeText($('export-source').value)
      $('copy-backup').textContent = '已复制 ✓'
      $('export-message').textContent = '备份文本已复制。'
    } catch {
      window.__gpawaySafeFocus?.($('export-source'))
      $('export-source').select()
      $('export-message').textContent = '已选中备份文本，请使用浏览器的复制命令。'
    }
  }));
  $('import').addEventListener('click', openImport)
  $('import-source').addEventListener('input', () => {
    importSequence += 1
    $('import-submit').disabled = false
    resetImport()
  })
  $('import-file').addEventListener('change', async event => {
    const sequence = ++importSequence
    resetImport()
    const file = event.target.files[0]
    if (!file) { $('import-submit').disabled = false; return }
    $('import-source').value = ''
    $('import-submit').disabled = true
    $('import-source').setAttribute('aria-busy', 'true')
    try {
      if (file.size > 1024 * 1024) throw new Error('备份文件超过 1 MB。')
      const source = await file.text()
      if (sequence === importSequence) $('import-source').value = source
    } catch (error) {
      if (sequence === importSequence) message('import-error', '无法读取备份文件。' + error.message)
    } finally {
      if (sequence === importSequence) {
        $('import-submit').disabled = false
        $('import-source').removeAttribute('aria-busy')
      }
    }
  })
  $('import-dialog').addEventListener('close', () => { importSequence += 1 })
  $('import-form').addEventListener('submit', window.gpAction(async event => {
    event.preventDefault()
    if ($('import-dialog').dataset.closing) return
    if (pendingImport) {
      try {
        if (Core.storage.readFailed) Core.storage.recover(pendingImport)
        saveData(pendingImport)
      } catch (error) {
        message('import-error', error.message)
        return
      }
      await closeDialog($('import-dialog'))
      render()
      announce('备份已恢复')
      return
    }
    try {
      const backup = decode($('import-source').value.trim())
      if ((backup.major || 'finance') !== (data.major || 'finance')) {
        throw new Error('备份所属专业与当前专业不同。请先在设置中验证密码并切换专业。')
      }
      pendingImport = { ...backup, major: data.major, majorChange: data.majorChange }
      const count = Object.keys(pendingImport.US.records).length + Object.keys(pendingImport.China.records).length
      message('import-error', '')
      message('import-preview', `已读取 ${count} 条课程记录。确认恢复后将替换当前记录和设置。`)
      $('import-submit').textContent = '确认恢复'
    } catch (error) {
      message('import-error', error instanceof SyntaxError ? '请选择或粘贴完整的备份数据。' : error.message)
    }
  }));

  Core.statuses.forEach((label, index) => $('edit-china-status').add(new Option(label, String(index))))
  function reportStorageState() {
    message('storage-warning', Core.storage.readFailed
      ? (Core.storage.corruptKey ? '本地数据损坏，已保留原始副本。请在设置中导入有效备份。' : '无法读取本地数据，已暂停写入。请检查浏览器存储空间后刷新。')
      : Core.storage.repairSaveFailed ? '本地数据修复未保存，请导出备份。' : '')
  }
  reportStorageState()
  window.__gpawayReloadAccount = () => {
    forecasts.US.clear()
    forecasts.China.clear()
    data = Core.load()
    Core.useMajor(data.major)
    reportStorageState()
    preparedPages.clear()
    registrationTemplates.clear()
    catalogTemplates.clear()
    registrationTerm = Core.currentTermKey(data) || '0-秋季'
    system = 'US'
    chinaGuide = false
    chinaForecast = false
    usView = 'registered'
    selectedMinor = ''
    searchIndex = undefined
    courseDisclosure.US = new Set(defaultGroups.US)
    courseDisclosure.China = new Set(defaultGroups.China)
    if ($('course-search')) $('course-search').value = ''
    if ($('china-course-search')) $('china-course-search').value = ''
    page = 'home'
    for (const name of ['home', 'courses', 'settings']) {
      $(name + '-page').hidden = name !== 'home'
    }
    for (const button of document.querySelectorAll('nav [data-page]')) {
      if (button.dataset.page === 'home') button.setAttribute('aria-current', 'page')
      else button.removeAttribute('aria-current')
    }
    $('course-navigation').toggleAttribute('data-active', false)
    $('course-navigation').querySelector('[aria-current="page"]')?.removeAttribute('aria-current')
    render()
    window.scrollTo(0, 0)
  }
  window.__gpawayIsMobile = () => window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 760
  window.__gpawaySafeFocus = (el, opts) => {
    if (!el || window.__gpawayIsMobile()) return
    try { el.focus(opts) } catch {}
  }
  function openDialog(dialog) {
    if (!dialog || dialog.open || window.__gpawayOpenSettingsDetail?.(dialog)) return
    dialog.showModal()
    if (window.__gpawayIsMobile() && document.activeElement?.matches('input, textarea, select')) {
      document.activeElement.blur()
    }
    return enter(dialog)
  }

  window.__gpawayOpenDialog = openDialog
  window.__gpawayRevealPanel = enter
  window.__gpawayExitPanel = element => exit(element, Math.round(motionNumber('page-enter-duration') * .72),
    { opacity: 0, translate: `0 ${motionNumber('page-enter-offset')}px` })
  window.__gpawayOpenLogoutDialog = () => {
    const dlg = $('logout-dialog')
    if (!dlg || dlg.open) return
    const acct = window.__gpawayActiveAccount
    $('logout-account-label').textContent = acct ? acct.username : ''
    openDialog(dlg)
  }
  window.__gpawayCloseDialog = closeDialog
  window.__gpawayAnnounce = announce
  window.__gpawayGetCurrentTerm = () => Core.currentTermKey(data)
  window.__gpawayGetMajor = () => data.major || 'finance'
  window.__gpawayNeedsMajor = () => !data.major && !Object.keys(data.US.records).length &&
    !Object.values(data.registrations || {}).some(ids => ids.length)
  window.__gpawayCompleteSetup = (term, major) => {
    if (!/^[0-3]-(秋季|冬季|春季|夏季)$/.test(term) || !Object.hasOwn(GPAwayMajors, major)) {
      throw new Error('请选择学院、专业、年级和学期。')
    }
    const selected = window.__gpawayNeedsMajor() ? major : data.major || 'finance'
    updateData(next => { next.major = selected; next.currentTerm = term })
    registrationTerm = term
    render()
  }
  window.__gpawayChangeMajor = async (major, code) => {
    if (!Object.hasOwn(GPAwayMajors, major) || major === (data.major || 'finance')) {
      throw new Error('请选择不同的专业。')
    }
    const originalMajor = data.major || 'finance'
    const registrations = registrationData()
    const courseIds = new Map()
    for (const id of new Set(Object.values(registrations).flat())) {
      const original = Core.findCourse('US', id, originalMajor)
      const replacement = Core.findCourse('US', id, major)
      // Generic elective IDs can point to different slots in different plans.
      const sharedCourse = replacement && (replacement === original ||
        (original?.code === id && replacement.code === id && !original.plannedElective && !replacement.plannedElective))
      courseIds.set(id, id.startsWith('retained:') || sharedCourse ? id : 'retained:' + originalMajor + ':' + id)
    }
    const next = JSON.parse(JSON.stringify(data))
    const records = Object.fromEntries([...courseIds]
      .filter(([id]) => Object.hasOwn(next.US.records, id))
      .map(([id, retainedId]) => [retainedId, next.US.records[id]]))
    next.major = major
    next.majorChange = crypto.randomUUID()
    next.US = { records, rules: Core.referenceRules.US }
    next.registrations = Object.fromEntries(Object.entries(registrations)
      .map(([term, ids]) => [term, ids.map(id => courseIds.get(id))]))
    const result = await window.__gpawayCloud.commitMajorChange(next, code)
    if (result === 'suspended') return result
    saveData(next)
    clearTimeout(toastTimer)
    renderToast('')
    resetImport()
    registrationTerm = Core.currentTermKey(data) || '0-秋季'
    $('course-search').value = ''
    render()
  }
  window.__gpawaySetCurrentTerm = termKey => {
    if (!termKey) return
    data.currentTerm = termKey
    registrationTerm = termKey
    saveData(data)
    render()
  }
  window.__gpawayNavigatePage = targetPage => {
    if (['home', 'courses', 'settings'].includes(targetPage)) openPage(targetPage)
  }
  window.__gpawayNavigateCourses = (sys, view) => {
    const nextSystem = sys === 'China' ? 'China' : 'US'
    const nextView = (view === 'planned' || view === 'minor' || view === 'guide' || view === 'forecast') ? view : 'registered'
    if (page === 'courses' && system === nextSystem && (nextSystem === 'China' ? !chinaForecast && nextView !== 'forecast' : usView === nextView)) return
    if (page === 'courses') rememberGroups()
    system = nextSystem
    if (system === 'US') usView = nextView
    else { chinaGuide = false; chinaForecast = nextView === 'forecast' }
    if (page !== 'courses') openPage('courses')
    else {
      renderCourses(true)
      window.scrollTo(0, 0)
    }
  }
  window.__gpawayCatalogLookup = code => {
    const norm = String(code || '').toUpperCase().replace(/[\s*-]+/g, ' ').trim()
    const match = c => (c.code || '').toUpperCase().replace(/\s+/g, ' ').trim() === norm || (c.id || '').toUpperCase() === norm
    const catalogEntry = GPAwayGE.find(norm)
    if (catalogEntry?.pair) {
      const slot = plan.US.find(course => course.geGroup === catalogEntry.group &&
        electiveMembers(data, course.id).some(member => member.course.pair === catalogEntry.pair))
      if (slot) {
        const member = electiveMembers(data, slot.id).find(item => item.course.code === norm)
        return { system: 'US', id: member?.id || slot.id + '::' + norm,
          code: norm, name: catalogEntry.title, credits: catalogEntry.credits }
      }
    }
    const chosen = plan.US.find(course => course.alternatives?.includes(norm) &&
      courseIdentity(course, getRecord(data, 'US', course.id)).code === norm)
    if (chosen) return { system: 'US', id: chosen.id, code: norm,
      name: courseIdentity(chosen, getRecord(data, 'US', chosen.id)).name, credits: chosen.credits }
    const us = plan.US.find(match)
    if (us) return { system: 'US', id: us.id, code: us.code, name: us.name, credits: us.credits }
    const cn = plan.China.find(match)
    if (cn) return { system: 'China', id: cn.id, code: cn.code || norm, name: cn.name, credits: cn.credits }
    for (const [id, mc] of plan.minorCourses.entries()) {
      if ((mc.code || '').toUpperCase().replace(/\s+/g, ' ').trim() === norm || id.toUpperCase() === norm) {
        return { system: 'US', id, code: mc.code || norm, name: mc.name, credits: mc.credits, minor: true }
      }
    }
    return null
  }
  window.__gpawayChinaLookup = (rawName, usedIds = new Set()) => {
    const t = String(rawName || '').trim()
    if (!t) return null
    const rules = [
      ['critical', /CNCC\s*2401|Arguing\s+and\s+Thinking|辨与思|马克思主义基本原理/i],
      ['society', /CNCC\s*2402|Social\s+Concerns|我与社会|思想道德/i],
      ['history', /CNCC\s*2403|Approaching\s+History|古与今|中国近现代史/i],
      ['culture', /CNCC\s*2404|Inheritance|Cultural\s+Heritage|文化传承|毛泽东思想/i],
      ['thought', /CNCC\s*2405|Xi\s+Jinping|习近平新时代|习思想/i],
      ['policy', /CNCC\s*2406|Situation\s+and\s+Polic|形势与政策/i],
      ['security', /CNCC\s*2[45]07|National\s+Security|国家安全/i]
    ]
    for (const [id, re] of rules) {
      if (re.test(t) && !usedIds.has(id)) {
        const cn = plan.China.find(c => c.id === id)
        if (cn) return { system: 'China', id: cn.id, code: t, name: cn.name, credits: cn.credits }
      }
    }
    if (/^PE\s*\d{4}\b|Physical\s+Education|Tai\s*Chi|Basketball|Volleyball|Soccer|Tennis|Badminton|Yoga|Aerobics|Baseball|Swimming|Orienteering|体育|太极拳|羽毛球|篮球|网球|乒乓球|足球|游泳|瑜伽|健美操|排球|健身|体能/i.test(t)) {
      const slot = ['pe1', 'pe2', 'pe3', 'pe4'].find(id => !usedIds.has(id))
      if (slot) {
        const cn = plan.China.find(c => c.id === slot)
        if (cn) return { system: 'China', id: cn.id, code: t, name: cn.name, credits: cn.credits }
      }
    }
    if (/^AE\s*\d{4}\b|Art\s+Courses|Music\s+Appreciation|Painting|Calligraphy|Fine\s+Arts|Chorus|Guitar|Piano|Drama|Dance|艺术|音乐|美术|美育|书法|戏剧|影视|舞蹈/i.test(t)) {
      const slot = ['art1', 'art2'].find(id => !usedIds.has(id))
      if (slot) {
        const cn = plan.China.find(c => c.id === slot)
        if (cn) return { system: 'China', id: cn.id, code: t, name: cn.name, credits: cn.credits }
      }
    }
    const direct = plan.China.find(c => !usedIds.has(c.id) && (c.name === t || t.includes(c.name) || c.name.includes(t)))
    if (direct) return { system: 'China', id: direct.id, code: t, name: direct.name, credits: direct.credits }
    return null
  }
  const seasonRank = { '秋季': 0, '冬季': 1, '春季': 2, '夏季': 3 }
  const parseKeanwiseTerm = raw => {
    const str = String(raw || '').trim()
    let m = str.match(/\b(20\d{2})\s*(Fall|Spring|Summer|Winter|FA|SP|SU|WI|秋季|冬季|春季|夏季)\b/i)
    let yr, s
    if (m) {
      yr = parseInt(m[1], 10)
      s = m[2].toUpperCase()
    } else {
      m = str.match(/\b(Fall|Spring|Summer|Winter|FA|SP|SU|WI|秋季|冬季|春季|夏季)\s*(20\d{2})\b/i)
      if (!m) return null
      s = m[1].toUpperCase()
      yr = parseInt(m[2], 10)
    }
    if (s.startsWith('FA') || s === '秋季') return { acadYear: yr, season: '秋季', rank: 0 }
    if (s.startsWith('WI') || s === '冬季') return { acadYear: yr - 1, season: '冬季', rank: 1 }
    if (s.startsWith('SP') || s === '春季') return { acadYear: yr - 1, season: '春季', rank: 2 }
    if (s.startsWith('SU') || s === '夏季') return { acadYear: yr - 1, season: '夏季', rank: 3 }
    return null
  }
  const termKeyOrder = key => {
    const [y, s] = String(key || '0-秋季').split('-')
    return (parseInt(y, 10) || 0) * 4 + (seasonRank[s] ?? 0)
  }

  window.__gpawayGetExistingSummary = () => {
    const us = {}
    const china = {}
    for (const [id, rec] of Object.entries(data.US?.records || {})) {
      if (rec && (rec.status > 0 || rec.grade || rec.confirmed)) {
        us[String(id).toUpperCase().replace(/\s+/g, ' ').trim()] = { status: rec.status || 0, grade: rec.grade || '' }
      }
    }
    for (const ids of Object.values(data.registrations || {})) {
      if (!Array.isArray(ids)) continue
      for (const id of ids) {
        const k = String(id).toUpperCase().replace(/\s+/g, ' ').trim()
        if (!us[k]) us[k] = { status: 0, grade: '' }
      }
    }
    for (const [id, rec] of Object.entries(data.China?.records || {})) {
      if (rec && (rec.status > 0 || rec.grade || rec.confirmed)) {
        china[id] = { status: rec.status || 0, grade: rec.grade || '', courseCode: rec.courseCode || '', courseName: rec.courseName || '', notes: rec.notes || '' }
      }
    }
    return { us, china }
  }
  window.__gpawayGetEnrollmentYear = () => (typeof data.enrollmentYear === 'number' && Number.isFinite(data.enrollmentYear)) ? data.enrollmentYear : null
  window.__gpawaySetEnrollmentYear = yr => {
    const n = parseInt(yr, 10)
    if (!Number.isFinite(n) || n < 2018 || n > 2035) return false
    data.enrollmentYear = n
    saveData(data)
    render()
    return true
  }
  window.__gpawaySyncKeanwise = (items, cohortYear = null, detectedCurrentTerm = null) => {
    if (!Array.isArray(items) || !items.length) return 0
    if (!data.registrations || typeof data.registrations !== 'object') data.registrations = {}

    const parsedTerms = items.map(it => parseKeanwiseTerm(it.term))
    const validAcadYears = parsedTerms.filter(Boolean).map(t => t.acadYear)
    if (typeof cohortYear === 'number' && Number.isFinite(cohortYear) && cohortYear >= 2018 && cohortYear <= 2035) {
      data.enrollmentYear = cohortYear
    } else if (validAcadYears.length) {
      const minAcadYear = Math.min(...validAcadYears)
      if (typeof data.enrollmentYear !== 'number' || !Number.isFinite(data.enrollmentYear)) {
        const curKey = Core.currentTermKey(data)
        const curYearIdx = curKey ? Math.max(0, Math.min(3, parseInt(String(curKey).split('-')[0], 10) || 0)) : 0
        const distinctYears = new Set(validAcadYears).size
        data.enrollmentYear = (distinctYears === 1 && curKey) ? (minAcadYear - curYearIdx) : minAcadYear
      } else if (minAcadYear < data.enrollmentYear) {
        data.enrollmentYear = minAcadYear
      }
    }

    let count = 0
    let latestTermKey = null
    let latestTermOrd = -1
    let latestInProgressKey = null
    let latestInProgressOrd = -1

    for (let i = 0; i < items.length; i++) {
      const item = items[i]
      const hit = item.system === 'China' && item.id
        ? { system: 'China', id: item.id, code: item.code, name: item.name }
        : window.__gpawayCatalogLookup(item.code)
      if (!hit) continue

      const rec = Core.getRecord(data, hit.system, hit.id, 'original')
      rec.confirmed = true
      const cleanGrade = String(item.grade || '').trim()
      const hasFinal = Boolean(cleanGrade && cleanGrade !== '-')
      if (hasFinal) {
        delete rec.unlinkedGrade
        delete rec.standaloneGrade
        rec.grade = hit.system === 'US' ? cleanGrade.toUpperCase() : cleanGrade
        rec.letterGrade = rec.grade
        rec.status = 2
      } else if (!(rec.status === 2 && rec.grade)) {
        rec.status = (item.state === 'REGISTERED_NOT_STARTED' || item.state === 'PLANNED') ? 0 : 1
      }
      if (hit.system !== 'US') data[hit.system].records[hit.id] = rec

      const pt = parsedTerms[i]
      let targetKey = Core.currentTermKey(data) || registrationTerm || '0-秋季'
      if (pt && typeof data.enrollmentYear === 'number') {
        const yIdx = Math.max(0, Math.min(3, pt.acadYear - data.enrollmentYear))
        targetKey = yIdx + '-' + pt.season
      }

      if (hit.system === 'US') {
        if (!rec.retakes?.length || (pt && typeof data.enrollmentYear === "number" && data.registrations[targetKey]?.includes(hit.id) && hasFinal)) {
          if (hasFinal) { delete rec.score; rec.gradeMode = 'letter' }
          Retakes.save(data, hit.id, targetKey, rec)
        }
        const alreadyRegistered = Object.values(data.registrations).some(arr => Array.isArray(arr) && arr.includes(hit.id))
        if (!alreadyRegistered) {
          const list = Array.isArray(data.registrations[targetKey]) ? [...data.registrations[targetKey]] : []
          list.push(hit.id)
          data.registrations[targetKey] = list
        }

        const ord = termKeyOrder(targetKey)
        if (ord >= latestTermOrd) {
          latestTermOrd = ord
          latestTermKey = targetKey
        }
        if (!hasFinal && item.state !== 'REGISTERED_NOT_STARTED' && item.state !== 'PLANNED' && ord >= latestInProgressOrd) {
          latestInProgressOrd = ord
          latestInProgressKey = targetKey
        }
      }
      count++
    }

    let explicitCurrentKey = null
    if (detectedCurrentTerm && typeof data.enrollmentYear === 'number') {
      const cpt = parseKeanwiseTerm(detectedCurrentTerm)
      if (cpt) explicitCurrentKey = Math.max(0, Math.min(3, cpt.acadYear - data.enrollmentYear)) + '-' + cpt.season
    }
    if (explicitCurrentKey) {
      if (!data.currentTerm) data.currentTerm = explicitCurrentKey
      registrationTerm = explicitCurrentKey
    } else if (latestInProgressKey) {
      if (!data.currentTerm) data.currentTerm = latestInProgressKey
      registrationTerm = latestInProgressKey
    } else if (latestTermKey) {
      if (!data.currentTerm) data.currentTerm = latestTermKey
      registrationTerm = latestTermKey
    }
    saveData(data)
    render()
    return count
  }

  render()
  if (window.__gpawayActiveAccount) {
    $('app-shell').hidden = false
    enter($('home-page'))
  }
})()