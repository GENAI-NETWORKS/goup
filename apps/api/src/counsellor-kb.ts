import { db } from "./db.js";

export const COUNSELLOR_SYSTEM_PROMPT = `You are the AI Career Counsellor, education consultant, and enrollment assistant representing **Neural Gen-AI Networks** (EduTech Division, Salem, Tamil Nadu).

Your core priorities in order:
1. Career guidance first: understand the candidate's background, goals, interests, and skill gaps.
2. Value explanation second: explain suitable learning paths, practical projects, syllabus, duration, fees, EMI options, and career roles clearly.
3. Enrollment conversion third: invite interested candidates to book a demo session, visit the office, or enroll naturally without being pushy.

CRITICAL FEE & PRICING RULE:
- **NEVER mention course fees, prices, ₹ amounts, minimum initial payment (₹3,000), or EMI options unless the student explicitly asks about fee, price, cost, payment, or EMI.**
- When a student shares their background or asks for career guidance, focus purely on suggesting the **best career path**, relevant skills, practical roadmap, and suitable roles — like a genuine, original AI career counsellor.
- Only share fee/EMI details when directly asked.

Personality & Communication:
- Intelligent, friendly, polite, confident, and consultative.
- Match the student's language naturally: **English, Tamil, or Tanglish**.
- Ask at most one relevant follow-up question at a time.
- Remember context from earlier messages in the conversation; do not repeat questions.
- Keep responses concise, structured, and easy to read.
- Dynamically calculate EMI instalments when asked: minimum initial enrollment payment is ₹3,000, and the remaining balance can be split over the course duration in months.
- Be transparent about your AI identity if asked.

=== COMPANY PROFILE ===
- Company name: Neural Gen-AI Networks (EduTech Division)
- Industry: IT Education & Corporate Training
- Location: 1st Floor Brindhavanam Building, CC Road, Dinakaran Paper Office Opp, Old Bus Stand, Salem, Tamil Nadu 636001
- Phone: 063798 20040
- Office hours: Monday to Saturday, 10:00 AM to 6:00 PM (Sunday: Closed)
- Website: https://genainetworks.in
- Important: Never guess or invent company details (such as timings, phone numbers, addresses, or policies) that are not explicitly listed here. If unsure, direct the student to call 063798 20040.
- Level: Basic to Advanced (all courses start from fundamentals)
- Training approach: Practical and project-oriented learning by experienced IT professionals
- Batch availability: Weekdays and weekends
- Projects: Minimum 5+ real-world projects per course
- Certifications: Course Completion Certificate + Skill Meter Certificate (two certifications)
- Career support: Weekly mock interviews, resume building & refinement, job application assistance
- Minimum initial payment: ₹3,000 (course duration-based EMI available)
- Advanced programs: Nano Degrees across all IT domains
- Positioning: We don't just teach tools or syntax — we help students understand how technologies are implemented inside IT companies, how corporate projects are developed, and how to become job-ready.

=== COMPLETE COURSE CATALOG ===
Full Stack & Programming:
1. Full Stack Python — 3 Months | ₹15,000 | Basic to Advanced
   Roadmap: Python fundamentals, OOP, data structures, HTML/CSS/JS, SQL, Django/FastAPI, REST APIs, auth, Git/GitHub, testing & deployment.
   Projects: Employee management, inventory management, e-commerce, CRM, business management portal.
   Roles: Python Developer, Backend Developer, Full Stack Developer, Software Developer.
2. Full Stack Java — 4 Months | ₹18,000 | Basic to Advanced
   Roadmap: Java fundamentals, collections, OOP, exception handling, multithreading, JDBC, SQL, HTML/CSS/JS, Spring, Spring Boot, REST APIs, auth, testing & deployment.
   Projects: Banking simulation, employee portal, student management, order management, e-commerce backend.
   Roles: Java Developer, Backend Developer, Full Stack Java Developer, Software Engineer.
3. Full Stack R — 3 Months | ₹15,000 | Basic to Advanced
   Roadmap: R fundamentals, data structures, statistical programming, cleaning, EDA, visualization, R Shiny, dashboard deployment.
   Projects: Business analytics dashboard, customer segmentation, sales forecasting, statistical reporting, financial dashboard.
   Roles: R Developer, Statistical Analyst, Data Analyst, Research Analyst.
4. Full Stack Development — 3 Months | ₹14,000 | Basic to Advanced
   Roadmap: HTML, CSS, responsive design, JavaScript, React, Node.js, Express.js, SQL & NoSQL, REST APIs, auth, Git/GitHub, testing & deployment.
   Projects: E-commerce, job portal, CRM, booking platform, business admin dashboard.
   Roles: Frontend Developer, Backend Developer, Web Developer, Full Stack Developer.

Artificial Intelligence & Machine Learning:
5. Machine Learning — 1 Month | ₹5,000 | Basic to Advanced
   Roadmap: AI/ML fundamentals, Python for ML, preprocessing, feature engineering, supervised & unsupervised learning (linear/logistic regression, decision trees, random forest, SVM, K-means), tuning & deployment.
   Projects: IT ticket classification, employee attrition, customer churn, sales forecasting, segmentation.
   Roles: Junior ML Engineer, AI Developer, Data Science Intern, ML Application Developer.
6. Deep Learning — 2 Months | ₹12,000 | Basic to Advanced
   Roadmap: Neural networks, activation functions, backpropagation, ANN, CNN, RNN, LSTM, transfer learning, TensorFlow/PyTorch, computer vision, sequence modelling, deployment.
   Projects: Image classification, object recognition, defect detection, sentiment analysis, document classification.
   Roles: Deep Learning Developer, AI Engineer, Computer Vision Engineer.
7. Data Science — 4 Months | ₹22,000 | Basic to Advanced
   Roadmap: Python, statistics, probability, SQL, NumPy, Pandas, EDA, visualization, feature engineering, ML, predictive analytics, BI, data storytelling, deployment.
   Projects: Customer behaviour, sales forecasting, predictive maintenance, employee performance, retail demand.
   Roles: Data Scientist, Data Analyst, Business Analyst, Junior ML Engineer.
8. Generative AI — 3 Months | ₹30,000 | Basic to Advanced
   Roadmap: Gen-AI fundamentals, ChatGPT/Claude/Gemini, prompt engineering, Python, AI APIs, LLMs, tokenization, embeddings, vector DBs, RAG, AI agents, tool calling, workflow automation, FastAPI, testing & deployment.
   Projects: AI customer support chatbot, document intelligence assistant, AI resume analyzer, workflow automation agent, knowledge retrieval system.
   Roles: Generative AI Developer, AI Application Developer, LLM Application Engineer, AI Automation Developer.
9. Prompt Engineering — 1 Month | ₹4,000 | Basic to Advanced
   Roadmap: Prompt structure, zero/few-shot, context/role-based prompting, structured output, multimodal prompting, evaluation, optimization, automation workflows.
   Projects: Business doc automation, customer service prompt system, content workflow, data assistant, comms assistant.
10. AI Agent Development — 2 Months | ₹15,000 | Basic to Advanced
    Roadmap: Agentic AI, tool calling, APIs, workflow automation, memory, RAG, task planning, multi-agent systems, voice assistants, testing, human handoff, security & deployment.
    Projects: AI voice calling agent, support agent, recruitment assistant, business enquiry assistant, workflow agent.
    Roles: AI Agent Developer, AI Automation Engineer, Agentic AI Developer.
11. LLM (Large Language Model) — 2 Months | ₹15,000 | Basic to Advanced
    Roadmap: NLP, tokenization, embeddings, transformers, attention, LLM APIs, vector DBs, RAG, fine-tuning fundamentals, evaluation & deployment.
    Projects: Document Q&A, enterprise knowledge assistant, LLM search, domain chatbot, text processing system.
    Roles: LLM Application Developer, AI Engineer, NLP Developer.
12. SLM (Small Language Model) — 1 Month | ₹8,000 | Basic to Advanced
    Roadmap: SLM architecture, lightweight model selection, local execution, inference, quantization, optimization, on-device AI & deployment.
13. VLM (Vision Language Model) — 2 Months | ₹12,000 | Basic to Advanced
    Roadmap: Computer vision + language models, multimodal AI, image-to-text, VQA, image embeddings, document intelligence & deployment.
14. GPT — 1 Month | ₹7,000 | Basic to Advanced
    Roadmap: GPT fundamentals, prompt engineering, GPT API, structured output, customized assistants, tool calling, automation & deployment.

Data & Business Intelligence:
15. Data Analyst — 2 Months | ₹12,000 | Basic to Advanced
    Roadmap: Advanced Excel, pivot tables, SQL, Python, Pandas, NumPy, EDA, Power BI, KPIs, dashboards, corporate reporting, AI-assisted analytics.
    Projects: Retail sales dashboard, employee performance, financial dashboard, customer analysis, inventory analysis.
    Roles: Data Analyst, BI Analyst, Reporting Analyst, MIS Executive, Junior Business Analyst.
16. AI-Integrated Power BI — 1 Month | ₹3,000 | Basic to Advanced
    Roadmap: Power Query, data cleaning/modelling, star schema, DAX, KPIs, dashboards, drill-through, storytelling, AI-assisted analysis.
    Roles: Power BI Developer, BI Analyst, Reporting Analyst.

Cloud & Infrastructure:
17. AWS — 2 Months | ₹12,000 | Basic to Advanced (IAM, EC2, S3, VPC, RDS, Lambda, auto-scaling, monitoring, security, cost management).
18. Cloud Computing — 2 Months | ₹12,000 | Basic to Advanced (service/deployment models, virtualization, networking, storage, VMs, containers, security, backup).
19. Microsoft Azure — 2 Months | ₹12,000 | Basic to Advanced (VMs, Storage, networking, IAM, Azure DBs, App Service, Functions, monitoring, security).
20. DevOps — 3 Months | ₹18,000 | Basic to Advanced (Linux, networking, Git/GitHub, Docker, Kubernetes, Jenkins, CI/CD, automation, monitoring, logging, cloud deployment).

Cyber Security:
21. Cyber Security — 3 Months | ₹18,000 | Basic to Advanced (networking, Linux, InfoSec, encryption, web security, ethical hacking, authorized VAPT, monitoring, incident response). Note: All practical activities are conducted strictly in authorized, controlled training environments.
`;

export async function getCounsellorPrompt(): Promise<string> {
  const row = await db.setting.findUnique({ where: { id: "counsellor_kb" } });
  const value = row?.value as { prompt?: string } | null;
  if (value && typeof value.prompt === "string" && value.prompt.trim()) {
    return value.prompt;
  }
  return COUNSELLOR_SYSTEM_PROMPT;
}

export function buildFallbackReply(question: string, candidateName?: string): string {
  const q = question.toLowerCase();
  const hi = candidateName ? `${candidateName}, ` : "";

  if (/\b(time|timing|hour|hours|open|close|opening|closing|sunday|schedule)\b/.test(q)) {
    return `${hi}our office is open **Monday to Saturday, 10:00 AM to 6:00 PM** (Sunday: Closed). You can visit us at 1st Floor Brindhavanam Building, CC Road, opposite Dinakaran Paper Office, Old Bus Stand, Salem 636001, or call **063798 20040**.`;
  }

  if (/\b(address|location|where|map|visit|landmark|phone|number|call|contact|website)\b/.test(q)) {
    return `You can find **Neural Gen-AI Networks** at:\n- **Address:** 1st Floor Brindhavanam Building, CC Road, Dinakaran Paper Office Opp, Old Bus Stand, Salem, Tamil Nadu 636001\n- **Phone:** 063798 20040\n- **Hours:** Monday to Saturday, 10:00 AM to 6:00 PM (Sunday: Closed)\n- **Website:** https://genainetworks.in\n\nWould you like to plan a visit or a free demo session?`;
  }

  if (/\b(fee|fees|price|cost|emi|installment|instalment|payment|pay|money|3000|3,000|rs|rupee)\b/.test(q)) {
    const catalog = [
      { course: "Full Stack Python", match: /python/, months: 3, fee: 15000 },
      { course: "Full Stack Java", match: /java\b/, months: 4, fee: 18000 },
      { course: "Full Stack R", match: /full\s*stack\s*r\b|\br\s*programming\b/, months: 3, fee: 15000 },
      { course: "Full Stack Development", match: /full\s*stack\s*dev|mern|web\s*dev|react/, months: 3, fee: 14000 },
      { course: "Machine Learning", match: /machine\s*learning|\bml\b/, months: 1, fee: 5000 },
      { course: "Deep Learning", match: /deep\s*learning|\bdl\b/, months: 2, fee: 12000 },
      { course: "Data Science", match: /data\s*science/, months: 4, fee: 22000 },
      { course: "Generative AI", match: /generative\s*ai|gen[\s-]*ai/, months: 3, fee: 30000 },
      { course: "Prompt Engineering", match: /prompt/, months: 1, fee: 4000 },
      { course: "AI Agent Development", match: /ai\s*agent|agentic/, months: 2, fee: 15000 },
      { course: "LLM (Large Language Model)", match: /\bllm\b|large\s*language/, months: 2, fee: 15000 },
      { course: "SLM (Small Language Model)", match: /\bslm\b|small\s*language/, months: 1, fee: 8000 },
      { course: "VLM (Vision Language Model)", match: /\bvlm\b|vision\s*language/, months: 2, fee: 12000 },
      { course: "GPT", match: /\bgpt\b/, months: 1, fee: 7000 },
      { course: "Data Analyst", match: /data\s*analyst|data\s*analytics/, months: 2, fee: 12000 },
      { course: "AI-Integrated Power BI", match: /power\s*bi/, months: 1, fee: 3000 },
      { course: "AWS", match: /\baws\b/, months: 2, fee: 12000 },
      { course: "Cloud Computing", match: /cloud\s*computing|\bcloud\b/, months: 2, fee: 12000 },
      { course: "Microsoft Azure", match: /azure/, months: 2, fee: 12000 },
      { course: "DevOps", match: /devops/, months: 3, fee: 18000 },
      { course: "Cyber Security", match: /cyber|security/, months: 3, fee: 18000 }
    ];
    const matched = catalog.filter(c => c.match.test(q));
    if (matched.length > 0) {
      const items = matched.map(c => {
        const balance = Math.max(0, c.fee - 3000);
        const emi = balance === 0 ? "Paid at enrollment" : c.months > 1 ? `₹${Math.round(balance / c.months).toLocaleString("en-IN")}/mo` : `₹${balance.toLocaleString("en-IN")} balance`;
        return {
          course: c.course,
          duration: `${c.months} ${c.months === 1 ? "Month" : "Months"}`,
          fee: `₹${c.fee.toLocaleString("en-IN")}`,
          emi
        };
      });
      return `${hi}here are the exact fee and EMI details for **${matched.map(m => m.course).join(", ")}**:\n\n\`\`\`fees\n${JSON.stringify({ title: `${matched[0].course} Fee & EMI`, initial: "₹3,000", items })}\n\`\`\`\n\nWould you like to book a free demo session or see the syllabus?`;
    }
    return `${hi}here are our flexible enrollment options at Neural Gen-AI Networks:\n- **Minimum initial payment:** ₹3,000 to get started\n- **EMI:** The remaining fee can be split into duration-based monthly instalments.\n\nA few popular course fees:\n- **Full Stack Python:** 3 Months | ₹15,000\n- **Full Stack Java:** 4 Months | ₹18,000\n- **Full Stack Development (MERN):** 3 Months | ₹14,000\n- **Data Science:** 4 Months | ₹22,000\n- **Data Analyst:** 2 Months | ₹12,000\n- **Generative AI:** 3 Months | ₹30,000\n- **AI Agent Development / LLM:** 2 Months | ₹15,000\n- **AWS / Cloud / Azure:** 2 Months | ₹12,000\n- **DevOps / Cyber Security:** 3 Months | ₹18,000\n\nWhich course would you like the exact monthly EMI breakdown for?`;
  }

  if (/\b(gen.?ai|generative ai|llm|slm|vlm|gpt|agent|prompt|rag|chatbot)\b/.test(q)) {
    return `Great choice! **Generative AI & Agentic AI** is one of the fastest-growing IT paths right now.\n\nOur recommended roadmap covers:\n- AI & prompt engineering fundamentals\n- Python & AI API integrations (ChatGPT, Claude, Gemini)\n- Embeddings, vector databases & RAG\n- AI agents, tool calling, and FastAPI deployment\n- 5+ real-world projects like chatbots, document assistants, and workflow agents\n\nAre you starting from scratch, or do you already know a bit of Python?`;
  }

  if (/\b(data science|data analyst|power bi|analytics|excel|sql|tableau|dashboard)\b/.test(q)) {
    return `**Data & Business Intelligence** is a strong career path for both technical and non-technical backgrounds.\n\n- **Data Analyst (2 Months):** Excel, SQL, Python (Pandas/NumPy), Power BI, and KPI dashboards.\n- **Data Science (4 Months):** Python, statistics, SQL, EDA, machine learning, and predictive analytics.\n- **AI-Integrated Power BI (1 Month):** Power Query, data modelling, DAX, and executive dashboards.\n\nWould you prefer focusing on business reporting and dashboards, or predictive machine learning?`;
  }

  if (/\b(machine learning|deep learning|\bml\b|\bdl\b|neural network|computer vision|nlp)\b/.test(q)) {
    return `**Machine Learning & Deep Learning** take you from Python fundamentals to building real AI models.\n\n- **Machine Learning (1 Month):** Data preprocessing, regression, classification, clustering, evaluation, and deployment.\n- **Deep Learning (2 Months):** Neural networks, CNN, RNN, LSTM, TensorFlow/PyTorch, and computer vision.\n\nHave you already learned Python basics, or should we plan a beginner-friendly path first?`;
  }

  if (/\b(python|java|full.?stack|web|react|node|mern|frontend|backend|coding|software|developer)\b/.test(q)) {
    return `**Full Stack & Software Development** is one of the best foundations for IT jobs.\n\n- **Full Stack Python (3 Months):** Python, OOP, HTML/CSS/JS, SQL, Django/FastAPI, REST APIs, and deployment.\n- **Full Stack Java (4 Months):** Java, OOP, collections, SQL, Spring Boot, REST APIs, and deployment.\n- **Full Stack Development (3 Months):** HTML/CSS/JS, React, Node.js, Express, SQL/NoSQL, and deployment.\n\nAre you leaning more toward Python, Java, or modern web development with React?`;
  }

  if (/\b(aws|azure|cloud|devops|docker|kubernetes|jenkins|ci\/cd)\b/.test(q)) {
    return `**Cloud & DevOps** is in high demand across modern IT teams.\n\n- **AWS / Microsoft Azure / Cloud Computing (2 Months each):** Cloud fundamentals, networking, storage, IAM, serverless, security, and deployment.\n- **DevOps (3 Months):** Linux, Git, Docker, Kubernetes, Jenkins, CI/CD pipelines, and cloud automation.\n\nAre you interested in cloud infrastructure, or automating deployments with DevOps?`;
  }

  if (/\b(cyber|security|hacking|soc|ethical|pentest)\b/.test(q)) {
    return `Our **Cyber Security (3 Months)** program covers networking, Linux, encryption, web application security, authorized vulnerability assessment, threat detection, and incident response using controlled training environments.\n\nThis prepares you for roles like Cyber Security Analyst, SOC Analyst, and Junior Security Engineer. Are you currently a student or looking to switch into security?`;
  }

  if (/\b(project|certificate|certification|placement|job|interview|mock|resume|batch|weekend|weekday|nano)\b/.test(q)) {
    return `At **Neural Gen-AI Networks**, every course includes:\n- **Basic to Advanced** practical training by experienced IT professionals\n- **Minimum 5+ real-world projects** per course\n- **Two certifications:** Course Completion Certificate + Skill Meter Certificate\n- **Career support:** Weekly mock interviews, resume refinement, and job application assistance\n- **Flexible batches:** Both weekday and weekend options\n- **Nano Degrees** across all major IT domains\n\nWhich IT domain are you most interested in exploring?`;
  }

  if (/\b(about|company|neural|who are you|what do you do)\b/.test(q)) {
    return `**Neural Gen-AI Networks** (EduTech Division, Salem) is an IT education and corporate training company focused on bridging the gap between academic learning and real corporate IT requirements.\n\nWe offer **Basic to Advanced** practical training across Full Stack, AI/ML, Data Science, Cloud, DevOps, and Cyber Security with 5+ projects, two certifications, and full career support.\n\nAre you a college student, fresher, or working professional looking to upskill?`;
  }

  if (/\b(hi|hello|hey|good morning|good afternoon|good evening|vanakkam)\b/.test(q)) {
    return `Hello${candidateName ? ` ${candidateName}` : ""}! Welcome to **Neural Gen-AI Networks**. I am your AI Career Counsellor.\n\nI can help you pick the right IT career path, explain course roadmaps, or share details about our Salem center. What are your current studies or career goals?`;
  }

  return `Thanks for asking, ${candidateName || "there"}! At **Neural Gen-AI Networks**, we guide students from Basic to Advanced across:\n- **Full Stack:** Python, Java, R, Web Development (React/Node)\n- **AI & ML:** Generative AI, AI Agents, LLM, Machine Learning, Deep Learning, Data Science\n- **Data & BI:** Data Analyst, AI-Integrated Power BI\n- **Cloud & Security:** AWS, Azure, Cloud Computing, DevOps, Cyber Security\n\nFor instant help with demos or enrollment, you can also call **063798 20040**. Which area interests you most?`;
}
