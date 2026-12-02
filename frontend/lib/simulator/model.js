/*
 * The simulator's model: regions, households, policy rounds, eligibility, the
 * California layer, stability scoring, story generation and the summary.
 * Changed through a normal PR; see simulator/README.md for the checks.
 */
import { EngineAdapter } from './adapter.js';

    // ─── Regions ──────────────────────────────────────────────────────────────

    const REGIONS = [
      { id: "rural", name: "Rural / Small Town", example: "Rural Midwest, Appalachia, Deep South", housingMult: 0.62, otherMult: 0.87 },
      { id: "south-metro", name: "Southern Metro", example: "Atlanta, Charlotte, Nashville, San Antonio", housingMult: 0.88, otherMult: 0.94 },
      { id: "midwest-metro", name: "Midwest Metro", example: "Chicago, Detroit, Minneapolis, Columbus", housingMult: 0.90, otherMult: 0.95 },
      { id: "national-avg", name: "National Average", example: "Baseline — no regional adjustment", housingMult: 1.00, otherMult: 1.00, isDefault: true },
      { id: "northeast-metro", name: "Northeast Metro", example: "Philadelphia, Hartford, Providence", housingMult: 1.30, otherMult: 1.04 },
      { id: "west-metro", name: "Western Metro", example: "Portland, Seattle, Denver, Sacramento", housingMult: 1.45, otherMult: 1.07 },
      { id: "high-cost", name: "High-Cost Metro", example: "NYC, SF Bay Area, Boston, DC, LA", housingMult: 1.70, otherMult: 1.14 },
    ];

    function adjustExpenses(expenses, region) {
      if (!region || region.id === "national-avg") return { ...expenses };
      const adjusted = {};
      for (const [key, val] of Object.entries(expenses)) {
        if (key === "housing") {
          adjusted[key] = Math.round(val * region.housingMult);
        } else {
          adjusted[key] = Math.round(val * region.otherMult);
        }
      }
      return adjusted;
    }

    // ─── Household Data ───────────────────────────────────────────────────────

    // Each preset carries its own composition (adults, children, childrenAges,
    // adultsOver65). The California layer, the load-time regeneration and the
    // region screen's questions all read it from here.
    const HOUSEHOLDS = [
      {
        id: "single-mom",
        adults: 1, children: 2, childrenAges: [4, 9], adultsOver65: 0,
        name: "Maria — Single Mother",
        description: "Single mom, 2 kids (ages 4 & 9). Works part-time as a home health aide.",
        monthlyIncome: 1680,
        members: 3,
        mixedStatus: false,
        baselineQuality: 50,
        baselineNote: "This family starts at 50% stability. Maria is working and her kids are in school, but she can't absorb a $1,000 emergency. The safety net is the only thing between managing and crisis.",
        benefits: { snap: 760, medicaid: 890, tanf: 432, housing: 620, schoolLunch: 130, chip: 0, wic: 75 },
        annualCredits: { ctc: 2649, eitc: 7152, ctcNote: "CTC is $2,200/child but Maria owes $0 in taxes — so only the refundable Additional Child Tax Credit (ACTC) applies: 15% of earnings over $2,500, up to $1,700/child.", eitcNote: "Maximum EITC for a single filer with 2 qualifying children — her income is below the phaseout threshold. EITC is fully refundable." },
        expenses: { housing: 1150, food: 680, healthcare: 45, transportation: 280, childcare: 400, utilities: 190, clothing: 95, phone: 55, other: 100 },
        story: "Maria works 30 hours a week as a home health aide while her older child is in school. Without childcare assistance, she couldn't work at all. Every month is a balancing act — one car repair or sick day away from falling behind.",
      },
      {
        id: "elderly-couple",
        adults: 2, children: 0, childrenAges: [], adultsOver65: 2,
        incomeSource: "retirement",
        name: "James & Dorothy — Retired Couple",
        description: "Both 72. James has diabetes; Dorothy has early-stage Alzheimer's. Fixed income from Social Security.",
        incomeNote: "James receives $1,490/month from Social Security based on a career in warehouse and custodial work. Dorothy receives $850/month — she worked part-time for years before leaving the workforce to care for her mother. Their combined $2,340/month (2025 benefit levels) is below the national average for retired couples, but typical for low-income workers without pensions.",
        monthlyIncome: 2340,
        members: 2,
        mixedStatus: false,
        baselineQuality: 45,
        baselineNote: "This couple starts at 45% stability. They're managing diabetes, early-stage Alzheimer's, and rising medical costs on a fixed income. Without Medicare, Medicaid, and housing assistance, they could not stay in their home.",
        benefits: { snap: 351, medicare: 1640, medicaid: 480, housing: 410, liheap: 85, mealProgram: 120 },
        annualCredits: {},
        expenses: { housing: 980, food: 520, healthcare: 380, medications: 460, transportation: 150, utilities: 210, phone: 45, other: 80 },
        story: "James and Dorothy have lived in their apartment for 18 years. James spent his career in warehouse and custodial work; Dorothy worked part-time for years before leaving the workforce to care for her mother. Neither had access to a pension. James manages his diabetes with insulin and regular checkups. Dorothy's condition requires increasing support — they're trying to stay independent as long as possible.",
      },
      {
        id: "working-family",
        adults: 2, children: 3, childrenAges: [2, 7, 12], adultsOver65: 0,
        name: "The Johnsons — Working Family",
        description: "Two parents, 3 kids (ages 2, 7, 12). Dad works full-time warehouse; Mom works retail part-time.",
        baselineQuality: 52,
        baselineNote: "This family starts at 52% stability. Both parents are working and the kids are in school, but even with two incomes they can't absorb an unexpected expense. The safety net is the margin between stability and spiral.",
        monthlyIncome: 3200,
        members: 5,
        mixedStatus: false,
        benefits: { snap: 854, medicaid: 1800, schoolLunch: 195, wic: 75, housing: 380 },
        annualCredits: { ctc: 5790, eitc: 6376, ctcNote: "CTC is $2,200/child × 3 = $6,600 max. ~$690 offsets their federal tax; the rest comes back as the refundable ACTC, capped at $1,700/child.", eitcNote: "EITC for MFJ with 3+ children. Income is in the phaseout range, reducing the max $8,046 by ~$1,670." },
        expenses: { housing: 1400, food: 920, healthcare: 120, childcare: 580, transportation: 440, utilities: 260, clothing: 160, phone: 90, school: 85, other: 120 },
        story: "The Johnsons are doing everything right — both working, kids in school. But one unexpected expense can send them into a spiral. Their oldest needs braces; their youngest needs full-time childcare.",
      },
      {
        id: "mixed-status",
        adults: 2, children: 3, childrenAges: [3, 8, 13], adultsOver65: 0,
        name: "The Ramirez Family — Mixed-Status Family",
        description: "Two parents (ITINs, no SSNs), 3 US-citizen kids (ages 3, 8, 13). Dad: landscaping crew. Mom: house cleaning.",
        monthlyIncome: 2200,
        members: 5,
        mixedStatus: true,
        baselineQuality: 30,
        baselineNote: "The exclusion this family lives with is federal. The parents are barred from Medicaid, housing assistance, and the EITC \u2014 and H.R. 1, popularly known as the One Big Beautiful Bill (OBBB, signed July 2025), took the Child Tax Credit for their US-citizen children (about $3,600/year) by requiring the filer, not just the child, to have an SSN. What they receive flows through their citizen children: their share of CalFresh, children\u2019s Medicaid, school meals, and WIC. What they are owed is larger \u2014 in California their citizen children also qualify for a child-only CalWORKs cash grant (roughly $900\u2013$1,070/month depending on region; county practices vary) that, like most mixed-status families, they have never claimed. The gap between what the law owes their children and what reaches their budget is a design outcome, not an accident.",
        benefits: { snap: 552, childMedicaid: 900, schoolLunch: 195, wic: 75 },
        annualCredits: { ctc: 0, eitc: 0, ctcNote: "Under the TCJA (2018\u20132025), ITIN-filing parents could claim the CTC for children with valid SSNs \u2014 about $3,600/year in refundable ACTC (15% of earnings over $2,500, capped at $1,700/child). The OBBB now requires the filer to have an SSN, locking this family out entirely.", eitcNote: "The EITC has always required the filer to have a valid SSN. ITIN filers are ineligible regardless of their children's status." },
        expenses: { housing: 1200, food: 720, healthcare: 250, childcare: 350, transportation: 300, utilities: 200, clothing: 80, phone: 60, remittances: 150, other: 70 },
        story: "Carlos and Elena have lived in the US for 14 years. Carlos works on a landscaping crew \u2014 mowing, edging, planting \u2014 paid in cash, typically between $11 and $14 an hour depending on the job, averaging about 30 hours a week. Elena cleans two houses a week at $80\u2013$120 each, also cash. Together they bring in roughly $2,200 a month \u2014 more in summer when Carlos gets extra hours, less when it rains. They pay taxes with ITINs, contribute to Social Security they\u2019ll never collect, and their three children are American citizens. The parents have no access to Medicaid or housing assistance, and the federal tax code has never recognized them \u2014 no EITC ever, and the OBBB took the Child Tax Credit for their citizen children in July 2025. Their children, though, are American citizens with American entitlements: children\u2019s Medicaid, school meals, WIC, a share of CalFresh \u2014 and, in California, a child-only CalWORKs cash grant the family has never claimed. Applying would mean handing a county office proof of income, address, and household composition \u2014 a transaction many mixed-status families judge too dangerous. The safety net that exists on paper for the children is filtered through the parents\u2019 fear. Under the TCJA, they could claim the Child Tax Credit for their citizen children \u2014 about $3,600/year in refundable credits that helped cover school supplies, clothing, and bills. When the OBBB was signed in July 2025, that credit was taken away: the new law requires the filer to have an SSN, not just the children. They\u2019ve never been eligible for the EITC, which has always required the filer to have an SSN. As of 2026, they pay approximately $800 annually into a Medicare Trust Fund they are legally barred from ever using \u2014 part of the $6.4 billion undocumented immigrants contribute to Medicare each year.",
        statusNote: "This family files taxes with ITINs because the parents don\u2019t have SSNs. Their US-citizen children have SSNs. Under the TCJA (2018\u20132025), only the child needed an SSN for the CTC \u2014 so this family could claim it. The OBBB changed that: now the filer must also have an SSN. The EITC has always required the filer to have an SSN, so they\u2019ve never been eligible for that credit.",
      },
      {
        id: "undocumented",
        adults: 2, children: 2, childrenAges: [4, 10], adultsOver65: 0,
        name: "The Chen Family — Fully Undocumented",
        description: "Two parents (both undocumented, ITINs), 2 children born in China (ages 4, 10). Dad: restaurant kitchen. Mom: garment alterations. Family of four in one rented room.",
        incomeNote: "Wei works as a line cook in a Chinese restaurant for approximately $16/hour, averaging 28 hours/week. Lihua does alterations and piecework at a garment shop for roughly $14/hour, averaging 10 hours/week. Combined gross: ~$2,200/month ($26,400/year). Both file taxes with ITINs.",
        monthlyIncome: 2200,
        members: 4,
        mixedStatus: false,
        fullyUndocumented: true,
        baselineQuality: 28,
        baselineNote: "This family starts at 28% stability — the lowest of any household in the simulator. They are excluded from SNAP, Medicaid (federal), TANF, housing assistance, LIHEAP, and all federal tax credits. The federal safety net was never built for them. Their only federal benefits are WIC (no status verification) and school meals (no status verification).",
        benefits: { schoolLunch: 65, wic: 75 },
        annualCredits: { ctc: 0, eitc: 0, ctcNote: "The CTC has always required the child to have an SSN. This family's children were born in China and do not have SSNs. The parents file with ITINs. They have never been eligible for the Child Tax Credit.", eitcNote: "The EITC requires the filer to have a valid SSN. ITIN filers are ineligible. This family has never been eligible for the federal EITC." },
        expenses: { housing: 850, food: 580, healthcare: 0, childcare: 0, transportation: 160, utilities: 0, clothing: 20, phone: 40, remittances: 150, other: 40 },
        story: "Wei and Lihua Chen arrived in the US in early 2023 via the z\u01D2uxi\xE0n route \u2014 a pipeline that has brought tens of thousands of Chinese nationals through Ecuador and Central America to the US-Mexico border. They were fleeing economic hardship and political pressure in Fujian province. They settled in a city with an established Chinese community, renting a single room in a shared house for $850/month \u2014 all four of them in one room. Wei found work in a restaurant kitchen; Lihua does alterations at a garment shop. They have no health insurance. Mei (10) is in 4th grade; Jun (4) stays with a neighbor or comes to the garment shop with Lihua because they can\u2019t afford formal childcare. The family eats simply \u2014 rice, vegetables, whatever Wei brings home from the restaurant kitchen. Clothing comes from church donations and hand-me-downs. They have no car; Wei bikes to work and Lihua walks. Utilities are included in their room rent. The Chens file taxes with ITINs, contribute to Social Security they will never collect, and have never been eligible for a single federal tax credit or cash benefit. They send $150/month to Wei\u2019s parents in Fujian \u2014 a non-negotiable obligation that comes before almost everything else. The formal safety net barely knows they exist.",
        statusNote: "This family is fully undocumented. No member has an SSN, green card, or any qualified immigration status. The parents file taxes with ITINs. The children were born in China. They are ineligible for SNAP, federal Medicaid, TANF, housing vouchers, LIHEAP, the EITC, and the CTC. Their only federal benefits are programs that do not verify immigration status: WIC and school meals.",
      },
      {
        id: "middle-class",
        adults: 2, children: 2, childrenAges: [10, 7], adultsOver65: 0,
        name: "The Carters — Self-Employed Family",
        description: "Sarah runs a small home health aide business. David does contract IT work. 2 kids (ages 10, 7). Younger child has autism and receives therapy through Medicaid.",
        monthlyIncome: 6250,
        members: 4,
        mixedStatus: false,
        baselineQuality: 58,
        baselineNote: "This family starts at 58% stability. They earn more than the other households, but they\u2019ve already absorbed the ACA premium cliff \u2014 a $600\u2013$1,100/month cost increase when enhanced tax credits expired (the exact amount depends on plan tier and region). That shock alone moved them from comfortable to stretched.",
        benefits: { childMedicaid: 1800 },
        lostSubsidy: 850,
        annualCredits: { ctc: 4400, eitc: 0, ctcNote: "Full $2,200/child credit applied against their ~$4,700\u2013$4,900 estimated tax liability (varies with self-employment deductions). Entirely nonrefundable \u2014 reduces taxes owed but no cash refund.", eitcNote: "Income of $75K exceeds the $64,430 MFJ limit for 2 children. This family earns too much to qualify for the EITC." },
        waiverNote: "Their son qualifies for Medicaid through a disability waiver (often called a Katie Beckett or TEFRA waiver), which evaluates only the child\u2019s income and disability status \u2014 not the family\u2019s household income. This is why the family qualifies despite earning $75,000/year. As states face tighter Medicaid budgets under the OBBB, administrative reviews of disability waivers are expected to increase, and families like the Carters may face re-evaluation of their son\u2019s \u2018medical necessity\u2019 determination.",
        expenses: { housing: 1850, food: 950, insurancePremiums: 850, healthcare: 450, childcare: 200, transportation: 580, utilities: 250, clothing: 140, phone: 95, therapyCopays: 150, other: 150 },
        story: "Sarah built a small home health aide business from scratch \u2014 she employs two other caregivers and serves elderly clients in their homes. David does contract IT work while being the primary caregiver for their 7-year-old, who has autism and needs speech therapy, occupational therapy, and behavioral support. As self-employed workers with no employer coverage, they depended on the ACA marketplace for health insurance. The enhanced premium tax credits made their plan affordable at ~$300/month. When those credits expired on December 31, 2025, their premiums jumped by $600\u2013$1,100/month (depending on plan tier and region) \u2014 a shock the family wasn\u2019t prepared for. Their son\u2019s Medicaid disability waiver \u2014 which evaluates only the child\u2019s income and disability, not the family\u2019s \u2014 covers therapy services worth $21,600/year that they could never afford out of pocket. As states face budget pressure from OBBB Medicaid cuts, administrative reviews of disability waivers are expected to increase.",
      },
    ];

    // ─── Policy Rounds ────────────────────────────────────────────────────────

    const POLICY_ROUNDS = [
      {
        id: "snap-cut", title: "SNAP Benefits Reduction (OBBB)", chartLabel: "SNAP", programKey: "snap",
        programInfo: "SNAP (Supplemental Nutrition Assistance Program), commonly known as food stamps, is the nation's largest anti-hunger program. It provides monthly funds on an EBT card that families use to buy groceries. Eligibility is based on income and household size. For many families, SNAP is the difference between eating and going hungry.",
        description: "H.R. 1, popularly known as the One Big Beautiful Bill (OBBB), cuts $186 billion from SNAP over 10 years \u2014 one of the largest cuts in SNAP history. Work requirements are expanded to ages 55\u201364. Internet costs are stripped from shelter deductions, reducing benefits by ~$10/month for 65% of households. Starting FY2028, states must cost-share food benefits for the first time ever. (Note: This round compresses the projected 10-year impact into a single period for simulation purposes. Some provisions, including state cost-sharing, phase in through FY2028.)",
        cutPercent: 25, context: "SNAP serves 42 million Americans. CBO estimates 4.7 million people will lose average monthly enrollment. Up to 1.4 million children are at risk of losing automatic certification for free school meals (Urban Institute).",
        impactAreas: ["food"],
        appliesTo: (hh) => (hh.benefits.snap || 0) > 0,
      },
      {
        id: "snap-immigration", title: "SNAP Non-Citizen Eligibility Restrictions (OBBB)", chartLabel: "SNAP Immig.", programKey: "snap",
        programInfo: "Under previous law, several categories of lawfully present immigrants could access SNAP after meeting certain residency requirements. The OBBB narrows eligibility to only U.S. nationals, lawful permanent residents (green card holders), Cuban/Haitian entrants, and citizens of Compact of Free Association nations. Other non-citizen categories \u2014 including many people with work permits, TPS, or pending applications \u2014 are cut off. U.S.-citizen children in mixed-status families can still receive SNAP, but the household benefit is prorated to exclude ineligible members.",
        description: "The OBBB restricts SNAP to a narrow set of immigration categories. Mixed-status families face reduced household benefits as ineligible members are excluded from the calculation. Fear of immigration enforcement also drives a \u2018chilling effect\u2019 \u2014 eligible families avoid applying to protect undocumented members.",
        cutPercent: 0, isAwarenessRound: true, getCutPercent: () => 0,
        context: "CBO estimates that tightened eligibility rules will cause significant reductions in SNAP participation among lawfully present immigrants. The chilling effect \u2014 where eligible families avoid applying out of fear \u2014 could reduce participation by millions more.",
        impactAreas: [],
        appliesTo: (hh) => hh.mixedStatus || hh.fullyUndocumented,
        getAwarenessContent: (household) => {
          if (household.fullyUndocumented) {
            const familyName = household.isCustom ? "This family" : "The Chen family";
            return {
              type: "excluded",
              heading: familyName + " was never eligible for SNAP",
              message: familyName + " has no access to SNAP — no member of this household meets the citizenship or qualified immigration status requirements. They cannot apply, even for the children. The OBBB\u2019s tightened immigration categories reinforce what was already true for this family: the federal food assistance system does not include them. Their only food support is WIC (which does not verify immigration status) and what they can stretch from their income.",
              secondaryMessage: "The tightened enforcement climate also creates fear. " + familyName + " may avoid WIC renewals, school meal paperwork, or any interaction with government agencies — even for programs they qualify for.",
              qualityPenalty: 10,
            };
          }
          return {
            type: "excluded", heading: "Your family\u2019s SNAP benefits are at risk",
            message: "Even though the " + (household.isCustom ? "children in this household" : "Ramirez children") + " are U.S. citizens and qualify for SNAP, the OBBB\u2019s tightened immigration categories and the fear of immigration enforcement create real barriers. Many mixed-status families stop applying for benefits their children are legally entitled to, choosing hunger over the risk of exposure. Household benefit calculations that exclude ineligible members mean smaller checks even when families do apply.",
            secondaryMessage: "This is the \u2018chilling effect\u2019 \u2014 a policy that technically allows citizen children to receive help, while systematically discouraging families from seeking it.",
            qualityPenalty: 15,
          };
        },
      },
      {
        id: "oaa-nutrition", title: "Older Americans Act & LIHEAP Cuts", chartLabel: "OAA / LIHEAP", programKey: ["mealProgram", "liheap"],
        programInfo: "This round cuts two programs:\n\n\u2022 The Older Americans Act (OAA) Nutrition Program funds Meals on Wheels and congregate meal sites at senior centers, providing hot meals and daily wellness checks to homebound seniors. This is separate from SNAP grocery benefits.\n\n\u2022 LIHEAP (Low Income Home Energy Assistance Program) helps seniors and low-income households pay heating and cooling bills \u2014 so they don\u2019t have to choose between staying warm and buying food or medicine. LIHEAP serves approximately 6.7 million households annually.",
        description: "Flat funding for the OAA Nutrition Program amounts to a de facto cut as food, transportation, and labor costs rise. LIHEAP \u2014 which helps seniors pay heating and cooling bills \u2014 also faces reductions.",
        cutPercent: 25, context: "Meals on Wheels serves 2.6 million seniors. Over 7 million seniors age 60+ are food insecure, and one in three Meals on Wheels providers already has a waitlist. LIHEAP serves approximately 6.7 million households annually.",
        impactAreas: ["food", "utilities"],
        areaSubtitles: { food: "Meals on Wheels \u2014 separate from SNAP grocery benefits cut in the previous round", utilities: "LIHEAP energy assistance \u2014 helps pay heating and cooling bills" },
        appliesTo: (hh) => (hh.benefits.mealProgram || 0) > 0,
      },
      {
        id: "liheap-only", title: "LIHEAP Energy Assistance Cuts", chartLabel: "LIHEAP", programKey: ["liheap"],
        programInfo: "LIHEAP (Low Income Home Energy Assistance Program) helps low-income households pay heating and cooling bills — so they don't have to choose between staying warm and buying food or medicine. LIHEAP serves approximately 6.7 million households annually.",
        description: "LIHEAP faces reductions that will leave low-income families struggling to pay heating and cooling bills. The program helps families avoid utility shutoffs and dangerous temperatures.",
        cutPercent: 25, context: "LIHEAP serves approximately 6.7 million households annually. Utility shutoffs are a leading cause of housing instability for low-income families.",
        impactAreas: ["utilities"],
        areaSubtitles: { utilities: "LIHEAP energy assistance — helps pay heating and cooling bills" },
        appliesTo: (hh) => (hh.benefits.liheap || 0) > 0 && (hh.benefits.mealProgram || 0) === 0,
      },
      {
        id: "medicaid-cap", title: "Medicaid Funding Cuts (OBBB)", chartLabel: "Medicaid", programKey: ["medicaid", "childMedicaid"],
        programInfo: "Medicaid is a joint federal-state program that provides free or low-cost health coverage to low-income families, children, pregnant women, seniors, and people with disabilities. It covers doctor visits, hospital stays, prescriptions, mental health services, and long-term care. For children with disabilities, Medicaid often covers specialized therapies and supports that private insurance won't. Unlike Medicare, Medicaid is based on income, not age.",
        description: "The OBBB cuts roughly $900 billion to $1 trillion from Medicaid over 10 years (CBO estimates ~$911 billion net) \u2014 the largest cut in the program\u2019s history. Savings come primarily from new work requirements, 6-month redetermination cycles for expansion enrollees (Section 71107, starting January 2027), restrictions on state-directed payments, and limits on provider tax arrangements. A nearly 10-year moratorium (Section 71102, through September 30, 2034) blocks planned federal simplifications to enrollment and renewal processes, making it harder for eligible people to get and keep coverage.",
        cutPercent: 25, context: "Medicaid/CHIP cover ~77 million Americans. CBO estimates 7.8 million will lose coverage by 2034. Many of the 6.7 million WIC recipients qualify through adjunctive eligibility linked to Medicaid, SNAP, or TANF \u2014 so as those programs shrink, WIC enrollment drops too.",
        impactAreas: ["healthcare", "medications"],
        appliesTo: (hh) => ((hh.benefits.medicaid || 0) > 0 || (hh.benefits.childMedicaid || 0) > 0) && (hh.benefits.medicare || 0) === 0,
      },
      {
        id: "medicare-medicaid-combined", title: "Medicare & Medicaid Cuts", chartLabel: "Both Health", programKey: ["medicare", "medicaid"],
        perKeyCut: { medicare: 15, medicaid: 25 },
        programInfo: "James and Dorothy depend on both Medicare and Medicaid \u2014 and both are being cut at the same time. Medicare is their primary health insurance: hospital stays, doctor visits, and Part D prescription coverage for James\u2019s insulin. Medicaid fills the gaps Medicare doesn\u2019t cover: long-term care, home health aides, dental, vision, and the support services that help Dorothy manage early-stage Alzheimer\u2019s. Medicare is being hollowed out through provider reimbursement cuts \u2014 fewer doctors will accept it, wait times grow, and out-of-pocket costs rise. Medicaid is being cut through work requirements, 6-month redetermination cycles, and restrictions on state funding mechanisms that force states to slash eligibility and eliminate services. The result is a two-front assault on this couple\u2019s healthcare: the coverage they have is shrinking, and the coverage that fills the gaps is disappearing.",
        description: "James and Dorothy are hit from both sides. Medicare faces provider reimbursement cuts that reduce access to doctors, specialists, and affordable prescriptions \u2014 a 15% effective reduction. Medicaid faces roughly $900 billion to $1 trillion in structural cuts through work requirements, 6-month redetermination mandates, and restrictions on state-directed payments, threatening the long-term care, dental, vision, and Alzheimer\u2019s support services that Medicare doesn\u2019t cover \u2014 a 25% cut. Together, these cuts erode the entire healthcare safety net this couple depends on to stay in their home.",
        cutPercent: 0,
        getCutPercent: () => 0,
        customCutLogic: true,
        context: "Medicare covers over 69 million Americans (including those under 65 with disabilities). Medicaid covers ~77 million including low-income seniors who rely on it for services Medicare doesn\u2019t provide. For dual-eligible seniors like James and Dorothy, losing either program is devastating \u2014 losing both at once is catastrophic. Note: The OBBB includes a $50 billion Rural Health Transformation Program (2026\u20132030) to help rural hospitals survive these cuts, but it does not restore individual coverage.",
        impactAreas: ["healthcare", "medications"],
        appliesTo: (hh) => (hh.benefits.medicare || 0) > 0 && (hh.benefits.medicaid || 0) > 0,
      },
      {
        id: "medicaid-work-req", title: "Medicaid Work Requirements (OBBB)", chartLabel: "Work Req.", programKey: "medicaid",
        programInfo: "Starting January 1, 2027, the OBBB requires adults ages 19\u201364 on Medicaid expansion to work, attend school, or do community service for at least 80 hours per month — and verify compliance every 6 months. Enrollees must track and document monthly work hours, then submit proof during their semi-annual review — or lose coverage. Exemptions exist for parents of children under 14, pregnant women, caregivers of disabled family members, and tribal members. But when Arkansas tested work requirements in 2018, the majority of people who lost coverage actually met the requirement — they just couldn't navigate the reporting system.",
        description: "New work requirements force 18.5 million Medicaid expansion adults to maintain 80 hours/month of work, education, or community service and verify compliance every 6 months. Those who can't document their hours at review time — even if they've been working — lose coverage. This is not about whether you work. It's about whether you can prove it.",
        cutPercent: 20, context: "CBO projects work requirements alone will cause millions to lose coverage. In Arkansas\u2019s trial run, 18,164 people lost Medicaid over 7 months (June 2018\u2013January 2019) \u2014 most were working but couldn\u2019t complete the reporting.",
        impactAreas: ["workRequirement"],
        appliesTo: (hh) => (hh.benefits.medicaid || 0) > 0 && hh.id !== "elderly-couple",
      },
      {
        id: "aca-premium-cliff", title: "ACA Premium Subsidy Expiration (OBBB)", chartLabel: "ACA Premiums", programKey: [],
        programInfo: "The Affordable Care Act (ACA) marketplace allows individuals and families who don\u2019t get insurance through an employer to buy health coverage. Enhanced premium tax credits \u2014 enacted during COVID and extended through 2025 \u2014 made marketplace plans affordable for millions by capping premiums at a percentage of income. Without these credits, a family of four earning $75,000 could see monthly premiums jump by $600\u2013$1,100 or more, depending on plan tier, region, and family size.",
        description: "The OBBB did not renew enhanced ACA premium tax credits, which expired December 31, 2025. Nearly 23 million marketplace enrollees face massive premium spikes. For many working families, insurance becomes unaffordable overnight — even though they earn too much for Medicaid.",
        cutPercent: 0, isAwarenessRound: true, getCutPercent: () => 0,
        context: "Nearly 23 million Americans face premium increases. CBO projects approximately 4.2 million more uninsured by 2034 from the expiration of enhanced premium tax credits.",
        impactAreas: [],
        appliesTo: (hh) => (hh.lostSubsidy || 0) > 0,
        getAwarenessContent: (household) => {
          const monthly = household.lostSubsidy || 0;
          const annual = monthly * 12;
          return {
            type: "excluded", heading: "Your family has been priced out of health insurance",
            message: `When the enhanced premium tax credits expired on December 31, 2025, your family\u2019s health insurance premiums jumped by approximately ${formatMoney(monthly)}/month \u2014 that\u2019s ${formatMoney(annual)}/year (the exact amount depends on plan tier and region). As self-employed workers with no employer coverage, the ACA marketplace was your only option. Now you face an impossible choice: pay premiums you can\u2019t afford, downgrade to bare-bones coverage, or go uninsured entirely.`,
            secondaryMessage: "This isn\u2019t a benefit being \u2018cut\u2019 \u2014 it\u2019s a lifeline that was allowed to expire. Nearly 23 million Americans face the same premium shock. For families in the coverage gap \u2014 earning too much for Medicaid but not enough to absorb hundreds more per month in premiums \u2014 there is no safety net.",
            qualityPenalty: 15,
            forceTradeoff: true,
            tradeoffAreas: ["insurance"],
            tradeoffHeading: "What does this family do about insurance?",
            tradeoffSubtext: "Choose how this family responds to losing affordable coverage.",
          };
        },
      },
      {
        id: "ssn-tax-credits", title: "New Tax Credit SSN Requirements (OBBB)", chartLabel: "SSN / Tax Cr.", programKey: [], cutPercent: 0,
        getCutPercent: () => 0, isAwarenessRound: true,
        programInfo: "The Child Tax Credit (CTC) is worth up to $2,200 per child under 17 for the 2025 tax year. It first reduces the taxes you owe — but most of it is nonrefundable, meaning if you owe little or no taxes, you don't get the full amount. The refundable portion (called the Additional Child Tax Credit, or ACTC) is capped at $1,700 per child and requires at least $2,500 in earned income. The Earned Income Tax Credit (EITC) is fully refundable — up to $8,046 for families with 3+ children, $7,152 for 2 children, or $4,328 for 1 child. Both credits require the filer (and spouse if filing jointly) to have a valid Social Security Number. Tax credits are not counted as income for programs like SNAP, Medicaid, or housing assistance.",
        description: "The OBBB now requires that both the filer (and spouse) and each qualifying child have valid SSNs to claim the CTC. Under the TCJA, only the child needed an SSN \u2014 allowing ITIN-filing parents to claim the CTC for their US-citizen children. Estimates range from 500,000 to 4.5 million U.S.-citizen children in mixed-status families who have been locked out of the Child Tax Credit (the range varies depending on methodology and definition of \u2018mixed-status family\u2019).",
        context: "Millions of U.S.-citizen children live in mixed-status families where parents file with ITINs. Their parents pay billions in taxes annually but can no longer access credits designed to keep children out of poverty.",
        impactAreas: [],
        appliesTo: (hh) => {
          const credits = hh.annualCredits || {};
          return (credits.ctc || 0) > 0 || (credits.eitc || 0) > 0 || credits.ineligible || hh.mixedStatus || hh.fullyUndocumented;
        },
        getAwarenessContent: (household) => {
          if (household.fullyUndocumented) {
            const caStateCredits = (household.caAnnualCredits && household.caAnnualCredits.caleitc) || 0;
            const hasCACredits = household.caState && caStateCredits > 0;
            const caStateCreditsStr = "$" + caStateCredits.toLocaleString();
            const familyName = household.isCustom ? "This family" : "The Chen family";
            const caMessage = hasCACredits
              ? " But California recognizes their contributions: as ITIN filers, they are eligible for CalEITC and the Young Child Tax Credit, worth " + caStateCreditsStr + "/year. This is the only tax credit this family has ever been able to claim."
              : household.caState
                ? " California's CalEITC and Young Child Tax Credit allow ITIN filers to claim state tax credits — but this household's income exceeds the $32,900 eligibility threshold."
                : "";
            return {
              type: "excluded",
              heading: hasCACredits ? (familyName + " was never eligible — but California provides " + caStateCreditsStr + "/year") : (familyName + " has never been eligible for federal tax credits"),
              message: familyName + " files taxes with ITINs. No member of this household has a Social Security Number. The CTC requires the child to have an SSN — their children, born in China, do not. The EITC requires the filer to have an SSN. These are not new exclusions from the OBBB — this family has been locked out of federal tax credits from the start. They pay into Social Security and Medicare every paycheck, but the tax code has never recognized their children or their labor with a single dollar of credit." + caMessage,
              secondaryMessage: hasCACredits
                ? "The federal tax system excludes them entirely. California is the only government that gives them anything back."
                : "They pay taxes. They get nothing back. The federal safety net was designed as if they don't exist.",
              qualityPenalty: hasCACredits ? 0 : 5,
            };
          }
          if (household.mixedStatus) {
            const numChildren = household.isCustom ? (household.children || 0) : 3;
            const annualIncome = household.monthlyIncome * 12;
            const ctcLost = Math.min(numChildren * 1700, Math.max(0, (annualIncome - 2500) * 0.15));
            const ctcLostStr = "$" + ctcLost.toLocaleString();
            const childrenDesc = numChildren === 1 ? "their US-citizen child" : ("their " + numChildren + " US-citizen children");

            // CA CalEITC/YCTC: ITIN filers ARE eligible — partially replaces lost federal credits
            const caStateCredits = (household.caAnnualCredits && household.caAnnualCredits.caleitc) || 0;
            const hasCACredits = household.caState && caStateCredits > 0;
            const netLoss = hasCACredits ? Math.max(0, ctcLost - caStateCredits) : ctcLost;
            const netLossStr = "$" + netLoss.toLocaleString();
            const caStateCreditsStr = "$" + caStateCredits.toLocaleString();

            // CA buffer messaging
            const caBufferMsg = hasCACredits
              ? " However, because this household is in California, they are eligible for the CalEITC and Young Child Tax Credit (YCTC) — worth " + caStateCreditsStr + "/year. Unlike federal tax credits, California allows ITIN filers to claim these credits. This partially offsets the federal loss, but a gap of " + netLossStr + "/year remains."
              : household.caState
                ? " California's CalEITC and Young Child Tax Credit (YCTC) allow ITIN filers to claim state tax credits — a critical difference from federal policy. However, this household's income exceeds the $32,900 CalEITC eligibility limit, so the state credits do not apply here."
                : "";

            if (household.isCustom) {
              return {
                type: "excluded", heading: hasCACredits ? ("Federal credits lost: " + ctcLostStr + "/year — California offsets " + caStateCreditsStr) : ("Your family already lost " + ctcLostStr + " a year"),
                message: "Under the TCJA (2018\u20132025), ITIN-filing parents could claim the Child Tax Credit for " + childrenDesc + " \u2014 about " + ctcLostStr + "/year that helped cover school supplies, clothing, and bills. When the OBBB was signed in July 2025, it required the filer to have an SSN, not just the children. Because the parents in this household file with ITINs, they were locked out entirely. They were never eligible for the EITC (which has always required filer SSNs), and now they\u2019ve lost the one tax credit their citizen children qualified them for." + caBufferMsg + " This loss is already reflected in your household\u2019s baseline stability score.",
                secondaryMessage: hasCACredits
                  ? "These parents still file taxes and contribute to Social Security and Medicare. California recognizes their contributions through CalEITC/YCTC eligibility — but the federal government does not."
                  : "These parents still file taxes. They still pay into Social Security and Medicare \u2014 approximately $800/year into a Medicare Trust Fund they are legally barred from ever using. But the one credit that recognized their children as Americans has been taken away.",
                qualityPenalty: 0,
                forceTradeoff: true,
                tradeoffAreas: ["taxCreditLoss"],
                tradeoffHeading: hasCACredits
                  ? "How does this family cope with the remaining " + netLossStr + "/year gap?"
                  : "How does this family cope without " + ctcLostStr + "/year in tax credits?",
                tradeoffSubtext: hasCACredits
                  ? "CalEITC and YCTC offset some of the loss, but " + netLossStr + "/year in federal credits is still gone. Choose how they fill the gap."
                  : "That money covered rent shortfalls, school supplies, clothing, and healthcare costs. Now it\u2019s gone. Choose how they fill the gap.",
              };
            }
            // Ramirez-specific: ACTC formula (same as custom path on line 503)
            const ramirezCtcLost = Math.min(numChildren * 1700, Math.max(0, (annualIncome - 2500) * 0.15));
            const ramirezNetLoss = hasCACredits ? Math.max(0, ramirezCtcLost - caStateCredits) : ramirezCtcLost;
            const ramirezNetLossStr = "$" + ramirezNetLoss.toLocaleString();
            const ramirezCAMsg = hasCACredits
              ? " However, because this household is in California, they are eligible for the CalEITC and Young Child Tax Credit (YCTC) — worth " + caStateCreditsStr + "/year. Unlike federal tax credits, California allows ITIN filers to claim these credits. This partially offsets the federal loss, but a gap of " + ramirezNetLossStr + "/year remains."
              : household.caState
                ? " California's CalEITC and Young Child Tax Credit (YCTC) allow ITIN filers to claim state tax credits — a critical difference from federal policy. However, this household's income exceeds the $32,900 CalEITC eligibility limit, so the state credits do not apply here."
                : "";
            return {
              type: "excluded", heading: hasCACredits ? ("Federal credits lost: $" + ramirezCtcLost.toLocaleString() + "/year — California offsets " + caStateCreditsStr) : ("Your family already lost $" + ramirezCtcLost.toLocaleString() + " a year"),
              message: "Under the TCJA (2018\u20132025), Carlos and Elena could claim the Child Tax Credit for their three US-citizen children \u2014 about $" + ramirezCtcLost.toLocaleString() + "/year in refundable credits (the ACTC: 15% of earnings over $2,500, up to $1,700/child) that helped cover school supplies, clothing, and bills. When the OBBB was signed in July 2025, it required the filer to have an SSN, not just the children. Because Carlos and Elena file with ITINs, they were locked out entirely. They were never eligible for the EITC (which has always required filer SSNs), and now they\u2019ve lost the one tax credit their citizen children qualified them for." + ramirezCAMsg + " This loss is already reflected in your household\u2019s baseline stability score.",
              secondaryMessage: hasCACredits
                ? "Carlos and Elena still file taxes and contribute to Social Security and Medicare. California recognizes their contributions through CalEITC/YCTC eligibility — but the federal government does not."
                : "They still file taxes. They still pay into Social Security and Medicare \u2014 approximately $800/year into a Medicare Trust Fund they are legally barred from ever using. But the one credit that recognized their children as Americans has been taken away.",
              qualityPenalty: 0,
              forceTradeoff: true,
              tradeoffAreas: ["taxCreditLoss"],
              tradeoffHeading: hasCACredits
                ? "How does this family cope with the remaining " + ramirezNetLossStr + "/year gap?"
                : ("How does this family cope without $" + ramirezCtcLost.toLocaleString() + "/year in tax credits?"),
              tradeoffSubtext: hasCACredits
                ? "CalEITC and YCTC offset some of the loss, but " + ramirezNetLossStr + "/year in federal credits is still gone. Choose how they fill the gap."
                : "That money covered rent shortfalls, school supplies, clothing, and healthcare costs. Now it\u2019s gone. Choose how they fill the gap.",
            };
          }
          const credits = household.annualCredits || {};
          const totalCredits = (credits.ctc || 0) + (credits.eitc || 0);
          return {
            type: "protected", heading: "Your household is not directly affected",
            message: totalCredits > 0
              ? `Your family has valid SSNs and will continue to receive approximately ${formatMoney(totalCredits)} per year in tax credits (CTC/ACTC + EITC) at tax time. The exact amount depends on your tax liability and income. But across the country, millions of US-citizen children in mixed-status families just lost their Child Tax Credit because the OBBB now requires the filer \u2014 not just the child \u2014 to have an SSN.`
              : "This policy targets working families with children who file taxes using ITINs. Under the TCJA, these families could claim the CTC for their US-citizen children. The OBBB took that away by requiring the filer to have an SSN.",
            secondaryMessage: "These families pay taxes, work essential jobs, and contribute to communities \u2014 and until the OBBB, their citizen children qualified for the same tax credits as any other American child.",
            qualityPenalty: 0,
          };
        },
      },
      {
        id: "tanf-cut", title: "TANF Cash Assistance Erosion (Budget Pressure)", chartLabel: "TANF", programKey: "tanf", isBudgetPressure: true,
        programInfo: "TANF (Temporary Assistance for Needy Families) provides monthly cash assistance to very low-income families with children. It helps cover basic needs like rent, diapers, and clothing when a family has little or no income. TANF also funds job training, childcare, and transportation to help parents get back to work. It is one of the last-resort safety net programs.",
        description: "TANF\u2019s federal block grant has been frozen at $16.5 billion since 1996 \u2014 losing over 40% of its value to inflation. While the OBBB does not cut TANF directly, the program\u2019s purchasing power continues to erode, and rising costs from other OBBB-driven changes (like Medicaid cuts shifting costs to states) put further pressure on TANF budgets. This round models the ongoing erosion.",
        cutPercent: 40, context: "TANF already reaches only 21 out of every 100 families in poverty \u2014 down from 68 in 1996. This round reflects budget erosion, not a specific OBBB provision. For California households, this pressure lands on CalWORKs \u2014 the state's TANF program \u2014 so this round reduces the CalWORKs grant shown, in addition to any California budget round.",
        impactAreas: ["cashAssistance"],
        appliesTo: (hh) => (hh.benefits.tanf || 0) > 0,
      },
      {
        id: "housing-cut", title: "Housing Assistance Under Pressure (Budget Pressure)", chartLabel: "Housing", programKey: "housing", isBudgetPressure: true,
        programInfo: "Federal housing assistance includes Section 8 vouchers (which help families pay rent in the private market) and public housing. These programs make it possible for low-income families, seniors, and people with disabilities to afford safe, stable housing. Without them, many would face homelessness or be forced into unsafe, overcrowded living situations.",
        description: "The OBBB does not directly cut housing assistance, but the fiscal environment it creates puts housing programs at serious risk. As federal spending shifts toward tax cuts and deficit reduction, discretionary programs like Section 8 and public housing face continued underfunding. Waitlists \u2014 already years long \u2014 are expected to grow. This round models projected housing pressure.",
        cutPercent: 35, context: "Only 1 in 4 eligible families currently receives federal housing assistance due to funding limitations. Low-income families may also receive LIHEAP (Low Income Home Energy Assistance Program), which helps pay heating and cooling bills. As housing budgets tighten, utility assistance programs like LIHEAP face parallel pressure — compounding the burden on families already struggling to keep the lights on. This round reflects projected budget pressure, not a specific OBBB provision.",
        impactAreas: ["housing", "utilities"],
        appliesTo: (hh) => (hh.benefits.housing || 0) > 0,
      },
      {
        id: "child-nutrition", title: "School Lunch & Child Nutrition Cuts", chartLabel: "School Meals", programKey: ["schoolLunch", "wic"],
        programInfo: "The National School Lunch Program provides free or reduced-price meals to children from low-income families during the school day. WIC (Women, Infants, and Children) provides nutrition assistance, healthy food, and health screenings to pregnant women, new mothers, and children under 5. Together, these programs are the frontline defense against childhood hunger and malnutrition.",
        description: "Free and reduced-price school meals face tighter eligibility \u2014 up to 1.4 million children are at risk of losing automatic certification for free meals when families lose SNAP (Urban Institute). WIC faces a cascading crisis: many of the 6.7 million WIC recipients qualify through adjunctive eligibility linked to Medicaid, SNAP, or TANF \u2014 so as those programs shrink, WIC enrollment drops too.",
        cutPercent: 35, context: "30 million children rely on school meal programs. For some, it\u2019s the only reliable meal of the day. CBO estimates ~$700 million in reduced federal school meal spending over 10 years.",
        impactAreas: ["schoolFood"],
        appliesTo: (hh) => (hh.benefits.schoolLunch || 0) > 0 || (hh.benefits.wic || 0) > 0,
      },
    ];

    const CA_POLICY_ROUNDS = [
      {
        id: "ca-medicaid-freeze",
        title: "Medi-Cal Enrollment Freeze & Budget Cuts",
        chartLabel: "Medi-Cal",
        programKey: ["medicalExpansion"],
        isCASpecific: true,
        programInfo: "Starting January 1, 2026, California froze new Medi-Cal enrollment for undocumented adults. Existing enrollees keep coverage if they complete annual renewal, but starting July 2027, certain adult members without satisfactory immigration status must pay $30/month. Dental benefits for this group end July 2026. As federal Medicaid cuts under the OBBB force California to absorb more costs, the state faces pressure to further restrict eligibility or reduce benefits.",
        description: "California's Medi-Cal expansion — which extended full-scope coverage regardless of immigration status — faces a two-front squeeze: federal Medicaid cuts shift costs to the state, and California's own budget constraints force enrollment freezes and new cost-sharing requirements. For mixed-status families who gained coverage through the expansion, these changes threaten the healthcare access that set California apart.",
        cutPercent: 30,
        context: "California's Medi-Cal program covers over 15 million residents — roughly 1 in 3 Californians. The 2024 expansion to all income-eligible adults regardless of immigration status was a landmark policy. Budget pressure now threatens to erode it.",
        impactAreas: ["healthcare"],
        appliesTo: (hh) => hh.caState && (hh.mixedStatus || hh.fullyUndocumented) && ((hh.caBenefits || {}).medicalExpansion || 0) > 0,
      },
      {
        id: "ca-budget-calworks",
        title: "CalWORKs Under State Budget Pressure",
        chartLabel: "CalWORKs",
        programKey: ["tanf"],
        isCASpecific: true,
        isBudgetPressure: true,
        programInfo: "CalWORKs is California's implementation of federal TANF, providing significantly higher cash grants than most states. But as federal TANF funding remains frozen at 1996 levels and California faces its own budget deficits, CalWORKs grants are vulnerable to cuts or freezes. California has historically protected CalWORKs during downturns, but the combination of federal Medicaid cuts, SNAP cost-sharing mandates, and declining state revenues creates unprecedented fiscal pressure.",
        description: "California's budget deficit, compounded by new federal cost-shifting from OBBB (states must absorb SNAP cost-sharing starting FY2028 and backfill Medicaid coverage losses), puts CalWORKs grants at risk. A 20% cut to CalWORKs would erase years of grant increases and push families deeper into poverty.",
        cutPercent: 20,
        context: "CalWORKs serves approximately 700,000 Californians. California's grants are among the highest in the nation but still fall short of covering basic needs in high-cost regions.",
        impactAreas: ["cashAssistance"],
        appliesTo: (hh) => hh.caState && ((hh.caBenefits || {}).calworksBoost || 0) > 0,
      },
    ];

    // ─── CA Protection Layer ─────────────────────────────────────────────────
    // Defines how CA state programs buffer federal policy round impacts.
    // Three tiers:
    //   "full"      — benefit key(s) fully protected from cut, tradeoff area(s) removed
    //   "partial"   — cut applies in full; a callout names the state program that offsets part of it
    //   "narrative" — cut applies normally, but CA buffer callout explains state context
    // Only active when caState === true on the household.

    const CA_BUFFER_CONFIG = {
      "child-nutrition": {
        level: "full",
        protectedKeys: ["schoolLunch"],
        removedAreas: ["schoolFood"],
        callout: "California's Universal Meals Program provides free breakfast and lunch to all TK-12 public school students regardless of income. School meals are fully protected for California families.",
        note: "WIC benefits are still affected by federal cuts. The Universal Meals Program covers school meals only, not supplemental nutrition for pregnant women, infants, and young children."
      },
      "housing-cut": {
        level: "partial",
        protectedKeys: [],
        removedAreas: [],
        callout: "California's CARE/FERA program provides a 32.5% utility discount that partially offsets LIHEAP cuts, but housing assistance cuts still apply in full.",
        // CARE offset is narrative here — the actual LIHEAP key cut still applies,
        // but the existing caBenefits.careDiscount provides separate ongoing value
      },
      "liheap-only": {
        level: "partial",
        protectedKeys: [],
        removedAreas: [],
        callout: "California's CARE/FERA program provides a 32.5% discount on electricity bills — a separate state-funded program that partially offsets the loss of federal LIHEAP assistance.",
      },
      "oaa-nutrition": {
        level: "partial",
        protectedKeys: [],
        removedAreas: [],
        callout: "California's CARE/FERA utility discount partially offsets LIHEAP cuts. Meals on Wheels funding remains vulnerable to federal OAA cuts.",
      },
      "tanf-cut": {
        level: "narrative",
        callout: null, // handled by existing buffer messages (CalWORKs boost)
      },
      "snap-cut": {
        level: "narrative",
        callout: null, // handled by existing buffer messages (CFAP for mixed-status)
      },
      "snap-immigration": {
        level: "narrative",
        callout: null, // handled by existing buffer messages
      },
      "medicaid-cap": {
        level: "narrative",
        callout: null, // handled by existing Medi-Cal buffer messages
      },
      "medicare-medicaid-combined": {
        level: "narrative",
        callout: null,
      },
      "medicaid-work-req": {
        level: "narrative",
        callout: null,
      },
      "ssn-tax-credits": {
        level: "narrative",
        // CA handling is built into getAwarenessContent — CalEITC/YCTC eligibility for ITIN filers
        // is surfaced dynamically based on household.caAnnualCredits.caleitc
        callout: null,
      },
    };

    // Helper: get CA buffer config for a round, returns null if no config or CA not active
    function getCABufferForRound(roundId, household) {
      if (!household || !household.caState) return null;
      return CA_BUFFER_CONFIG[roundId] || null;
    }

    const TRADEOFF_OPTIONS = {
      food: [
        { id: "skip-meals", label: "Skip meals to stretch food budget", severity: 3, detail: "Adults skip meals so children can eat. Nutrition suffers." },
        { id: "food-bank", label: "Rely on food banks (long waits, limited selection)", severity: 1, detail: "Food banks help but can't fully replace lost benefits." },
        { id: "cheap-food", label: "Switch to cheapest processed foods only", severity: 2, detail: "Calorie-dense but nutrient-poor. Health consequences follow." },
      ],
      healthcare: [
        { id: "skip-checkups", label: "Skip preventive care and checkups", severity: 2, detail: "Small problems become emergencies. ER visits cost more." },
        { id: "ration-meds", label: "Ration or skip medications", severity: 3, detail: "For chronic conditions, this can be life-threatening." },
        { id: "delay-treatment", label: "Delay treatment until it's urgent", severity: 2, detail: "Conditions worsen. Work and school days are lost." },
      ],
      housing: [
        { id: "overcrowding", label: "Double up with another family", severity: 2, detail: "Overcrowding strains relationships and violates lease terms." },
        { id: "unsafe-housing", label: "Move to cheaper, substandard housing", severity: 3, detail: "Mold, pests, lead paint. Kids' health and school performance decline." },
        { id: "late-rent", label: "Fall behind on rent — risk eviction", severity: 3, detail: "An eviction record makes future housing nearly impossible to find." },
      ],
      childcare: [
        { id: "quit-work", label: "Parent quits job to watch children", severity: 3, detail: "Lose income. Lose career trajectory. Deeper poverty." },
        { id: "older-sibling", label: "Older child stays home to babysit", severity: 2, detail: "Child misses school. Their education and future are impacted." },
        { id: "informal-care", label: "Use unlicensed informal care", severity: 2, detail: "No safety standards, no educational component, unpredictable availability." },
      ],
      transportation: [
        { id: "skip-transport", label: "Walk or skip trips to save on gas/fare", severity: 2, detail: "Miss appointments, limit job options, longer commutes." },
        { id: "skip-maintenance", label: "Skip car maintenance", severity: 2, detail: "Breakdowns mean missed work and expensive emergency repairs." },
        { id: "limit-activities", label: "Cut all non-essential trips", severity: 1, detail: "Kids miss activities. Social isolation increases." },
      ],
      utilities: [
        { id: "no-heat", label: "Reduce heating/cooling to dangerous levels", severity: 3, detail: "Hypothermia risk in winter. Heat stroke in summer." },
        { id: "shutoff-risk", label: "Fall behind on utility bills", severity: 2, detail: "Service shutoffs. Reconnection fees add to the debt spiral." },
        { id: "cut-internet", label: "Cancel internet service", severity: 1, detail: "Kids can't do homework. Job searching becomes harder." },
      ],
      medications: [
        { id: "split-pills", label: "Split pills or take half doses", severity: 3, detail: "Dangerous for medications that require precise dosing." },
        { id: "skip-refills", label: "Skip refills until symptoms worsen", severity: 3, detail: "Disease progression accelerates. Hospitalizations follow." },
        { id: "choose-meds", label: "Choose which medications to fill — can't afford all", severity: 2, detail: "Impossible choices between managing diabetes vs. blood pressure vs. pain." },
      ],
      taxCreditLoss: [
        { id: "skip-bills-tc", label: "Fall behind on rent or utilities \u2014 juggle which bills to pay", severity: 3, detail: "Without annual tax credits, the family can't keep up with bills. Every month is a gamble \u2014 pay rent and skip electricity, or keep the lights on and hope the landlord doesn't file for eviction." },
        { id: "avoid-healthcare-tc", label: "Stop seeking medical care to save money", severity: 3, detail: "Without Medicaid (parents are ineligible) and now without tax credit income to cover costs, the family avoids doctor visits, dental care, and prescriptions. Minor health issues become emergencies." },
        { id: "cut-essentials-tc", label: "Eliminate spending on diapers, clothing, and personal needs", severity: 2, detail: "Children go without diapers, school supplies, and seasonal clothing. Parents stop replacing worn-out shoes and basics. Hygiene products become a luxury." },
      ],
      schoolFood: [
        { id: "hungry-at-school", label: "Children go hungry during the school day", severity: 3, detail: "Without free or reduced lunch, and unable to afford packed meals, children sit in the cafeteria with nothing to eat. Hunger affects concentration, behavior, and learning." },
        { id: "pack-cheap-lunch", label: "Send kids with whatever\u2019s cheapest \u2014 crackers, ramen, leftovers", severity: 2, detail: "Parents cobble together what they can, but it\u2019s not enough nutrition for a growing child. Kids notice what other students are eating." },
        { id: "skip-lunch-stigma", label: "Children skip lunch to avoid the stigma of not being able to pay", severity: 2, detail: "Older children especially may choose to go without rather than be singled out in the cafeteria. They hide their hunger from teachers and friends." },
      ],
      insurance: [
        { id: "drop-coverage", label: "Drop health insurance entirely — go uninsured", severity: 3, detail: "One accident or illness away from medical bankruptcy. No preventive care, no prescriptions, no safety net." },
        { id: "catastrophic-plan", label: "Downgrade to a catastrophic plan with high deductible", severity: 2, detail: "$8,000+ deductible means you're paying full price for everything except emergencies. Routine care becomes unaffordable." },
        { id: "cut-elsewhere", label: "Keep coverage but slash other spending to cover premiums", severity: 2, detail: "Premiums eat $600-900 more per month. That money comes from food, savings, childcare, or falling behind on rent." },
      ],
      cashAssistance: [
        { id: "skip-bills", label: "Fall behind on rent or utilities — juggle which bills to pay", severity: 3, detail: "Without flexible cash, every month becomes a gamble. Pay rent and skip electricity? Pay the light bill and hope the landlord doesn't file for eviction?" },
        { id: "cut-essentials", label: "Eliminate spending on diapers, clothing, and personal needs", severity: 2, detail: "Children go without diapers, school supplies, and seasonal clothing. Parents stop replacing worn-out shoes and basics. Hygiene products become a luxury." },
        { id: "informal-work", label: "Take informal or under-the-table work to fill the gap", severity: 2, detail: "Unreported income risks disqualifying the family from other benefits. The work is often unsafe, unstable, and pays below minimum wage — but there's no other option." },
      ],
      workRequirement: [
        { id: "navigate-paperwork", label: "Track monthly hours and submit documentation at the 6-month review", severity: 1, detail: "You keep coverage — for now. But you need 6 months of pay stubs, timesheets, or employer letters ready for review. Hourly workers, gig workers, and people with multiple jobs face the hardest time assembling proof." },
        { id: "miss-deadline", label: "Miss the 6-month verification — lose all Medicaid coverage", severity: 3, overrideCut: 100, detail: "In Arkansas's trial run, the majority who lost coverage were actually working — they just couldn't complete the reporting. A missed deadline means total loss of coverage. Re-enrollment takes months. Medical bills pile up immediately." },
        { id: "reduce-hours", label: "Cut work hours to gather documentation and attend appointments", severity: 2, detail: "Ironically, the time spent proving you work enough can force you to work less. Lost wages compound the financial pressure \u2014 and if hours drop below 80 in any month, you fail the review anyway. (In reality, reduced income could increase SNAP benefits, partially cushioning the loss \u2014 but this simulator does not model that dynamic adjustment.)" },
      ],
    };

    const BENEFIT_NAMES = {
      snap: "SNAP (Food Stamps)", medicaid: "Medicaid", medicare: "Medicare", tanf: "TANF / CalWORKs (Cash Aid)",
      housing: "Housing Voucher", schoolLunch: "School Lunch Program", chip: "CHIP (Children\u2019s Health Insurance)",
      wic: "WIC", liheap: "LIHEAP (Energy Aid)", mealProgram: "Meals on Wheels",
      ctc: "Child Tax Credit", eitc: "Earned Income Tax Credit",
      childMedicaid: "Children\u2019s Medicaid",
      // CA programs
      calworks: "CalWORKs (CA Cash Aid)",
      medicalExpansion: "Medi-Cal Expansion",
      caleitc: "CalEITC + YCTC",
      cfap: "CFAP (CA Food Aid)",
      capi: "CAPI (CA Cash Aid)",
      careDiscount: "CARE/FERA Utility Discount",
      caChildcare: "CA Childcare Subsidy",
    };

    // ─── California State Programs ──────────────────────────────────────────────

    // CA sub-regions with income multipliers reflecting higher CA wages
    // CA minimum wage: $16.50/hr (2025) vs federal $7.25. BLS data shows CA wages
    // for service, warehouse, construction, and retail jobs run 15–35% above national
    // averages, varying by metro area. These multipliers are conservative estimates.
    const CA_SUBREGIONS = [
      { id: "ca-bay-area", name: "Bay Area", example: "San Francisco, Oakland, San Jose", housingMult: 1.85, otherMult: 1.16, incomeMult: 1.30, calworksRegion: 1 },
      { id: "ca-la-metro", name: "Los Angeles Metro", example: "LA County, Orange County", housingMult: 1.65, otherMult: 1.12, incomeMult: 1.22, calworksRegion: 1 },
      { id: "ca-san-diego", name: "San Diego", example: "San Diego County", housingMult: 1.55, otherMult: 1.10, incomeMult: 1.20, calworksRegion: 1 },
      { id: "ca-sacramento", name: "Sacramento / Capital Region", example: "Sacramento, Yolo, Placer", housingMult: 1.30, otherMult: 1.05, incomeMult: 1.18, calworksRegion: 1 },
      { id: "ca-central-valley", name: "Central Valley", example: "Fresno, Bakersfield, Stockton, Modesto", housingMult: 0.85, otherMult: 0.93, incomeMult: 1.10, calworksRegion: 2 },
      { id: "ca-inland-empire", name: "Inland Empire", example: "Riverside, San Bernardino", housingMult: 1.15, otherMult: 1.02, incomeMult: 1.15, calworksRegion: 2 },
    ];

    // CARE utility discount: 32.5% off electric bills
    // Income limits: CPUC schedule effective June 1, 2026 through May 31, 2027
    // (each additional person over 8: $11,360)
    const CARE_INCOME_LIMITS = { 1: 43280, 2: 43280, 3: 54640, 4: 66000, 5: 77360, 6: 88720, 7: 100080, 8: 111440 };

    // CAPI: state SSI equivalent for non-citizens. Max $1,207/month individual, $2,058/couple (2025)
    const CAPI_INDIVIDUAL = 1207;
    const CAPI_COUPLE = 2058;

    const CA_BENEFIT_NAMES = {
      calworks: "CalWORKs (CA Cash Aid)",
      calworksBoost: "CalWORKs (CA Cash Aid)",
      medicalExpansion: "Medi-Cal (Full-Scope Expansion)",
      caleitc: "CalEITC + YCTC (CA Tax Credits)",
      cfap: "CFAP (CA Food Assistance)",
      capi: "CAPI (CA Cash for Immigrants)",
      careDiscount: "CARE/FERA (Utility Discount)",
      caChildcare: "CA Childcare Subsidy",
    };

    // ─── Helpers ──────────────────────────────────────────────────────────────

    const SERVICE_COVERAGE_KEYS = ["childMedicaid", "medicaid", "medicare", "chip", "schoolLunch", "wic", "mealProgram", "medicalExpansion"];
    function getBenefitTotal(b) { return Object.values(b).reduce((s, v) => s + v, 0); }
    function getCashBenefitTotal(b) { return Object.entries(b).filter(([k]) => !SERVICE_COVERAGE_KEYS.includes(k)).reduce((s, [, v]) => s + v, 0); }
    function getExpenseTotal(e) { return Object.values(e).reduce((s, v) => s + v, 0); }
    function formatMoney(n) { return "$" + Math.round(n).toLocaleString(); }

    // ─── Eligibility Engine ────────────────────────────────────────────────────

    function calculateFPL(members) {
      // 2026 HHS poverty guidelines (ASPE; FR Doc. 2026-00755, Jan 15, 2026)
      if (members <= 0) return 0;
      return EngineAdapter.fplAnnual(members);
    }

    function calculateEligibility(income, adults, children, childrenAges, mixedStatus, adultsOver65, options) {
      const opts = options || {};
      const incomeSource = opts.incomeSource || "employment";
      const childcareCost = opts.childcareCost || 0;
      const housingCost = opts.housingCost || 0;
      const medicalCost = opts.medicalCost || 0;

      const members = adults + children;
      const annualIncome = income * 12;
      const baseFPL = calculateFPL(members);
      const schoolAgeChildren = (childrenAges || []).filter(a => a >= 5 && a <= 18).length;
      const underFiveChildren = (childrenAges || []).filter(a => a < 5).length;
      const isElderly = (adultsOver65 || 0) > 0;

      // CalFresh via the embedded verified engine — FFY2027 values (USDA FNA FY2027
      // COLA memo; CDSS ACIN I-40-26): allotments, $217–$308 standard deductions,
      // CA SUA $686, $769 shelter cap. CA MCE/BBCE 200% FPL gross screen (ACL 23-60);
      // elderly/disabled over 200% fall back to the net test (7 CFR 273.9(a)(2));
      // ineligible-member income proration per 7 CFR 273.11(c).
      const earnedIncomeForSnap = incomeSource === "retirement" ? 0 : incomeSource === "mixed" ? income * 0.5 : income;
      const cfRes = EngineAdapter.calfresh({
        adults, children, childrenAges, isElderly, mixedStatus,
        fullyUndocumented: opts.fullyUndocumented || false,
        earnedMonthly: earnedIncomeForSnap, unearnedMonthly: income - earnedIncomeForSnap,
        housingCost, childcareCost, medicalCost,
      });
      const snapEligible = cfRes.eligible;
      const snapMax = cfRes.maxAllotment;
      let snapBenefit = cfRes.amount;

      // Medicaid expansion: income ≤ 138% FPL
      // California compares monthly income with the DHCS rounded monthly chart
      // (ACWDL 26-01); national mode keeps annual FPL / 12. [Dec 2026 audit F-03]
      const medicaidLimit = opts.caMonthlyChart
        ? EngineAdapter.medicalLimits(members).adult138
        : baseFPL * 1.38 / 12; // Monthly comparison
      const adultMedicaidEligible = !mixedStatus && income <= medicaidLimit;
      // Children's Medicaid: ≤ 138% FPL — US-citizen children qualify regardless of parent immigration status
      const childMedicaidEligible = children > 0 && income <= medicaidLimit;
      const medicaidAdultValue = adultMedicaidEligible ? adults * 450 : 0;
      const medicaidChildValue = childMedicaidEligible ? children * 300 : 0;
      const medicaidEligible = adultMedicaidEligible || childMedicaidEligible;
      const medicaidTotal = medicaidAdultValue + medicaidChildValue;

      // CHIP: children at 138–200% FPL — mutually exclusive with children's Medicaid
      const chipLimit = baseFPL * 2.0 / 12;
      const chipEligible = children > 0 && !childMedicaidEligible && income <= chipLimit;
      const chipBenefit = chipEligible ? children * 170 : 0;

      // TANF: income ≤ ~50% FPL (very restrictive)
      const tanfLimit = baseFPL * 0.5 / 12;
      const tanfEligible = !mixedStatus && income <= tanfLimit && children > 0;
      const tanfAllotments = { 2: 300, 3: 432, 4: 500, 5: 575, 6: 650, 7: 725, 8: 800 };
      const tanfBenefit = tanfEligible ? (tanfAllotments[Math.min(members, 8)] || 800) : 0;

      // Housing: income ≤ 50% AMI (proxy: ~$35,000/year for family of 4)
      const housingIncomeLimit = (35000 * (members / 4)) / 12;
      const housingEligible = !mixedStatus && income <= housingIncomeLimit;
      const housingAllotments = { 1: 410, 2: 410, 3: 620, 4: 750, 5: 750, 6: 850, 7: 950, 8: 1050 };
      const housingBenefit = housingEligible ? (housingAllotments[Math.min(members, 8)] || 1050) : 0;

      // WIC: income ≤ 185% FPL, requires child under 5
      const wicLimit = baseFPL * 1.85 / 12;
      const wicEligible = income <= wicLimit && underFiveChildren > 0;
      const wicBenefit = wicEligible ? 75 : 0;

      // School Lunch (free): income ≤ 130% FPL, requires school-age children
      const schoolLunchLimit = baseFPL * 1.3 / 12;
      const schoolLunchEligible = income <= schoolLunchLimit && schoolAgeChildren > 0;
      const schoolLunchBenefit = schoolLunchEligible ? schoolAgeChildren * 65 : 0;

      // LIHEAP: income ≤ 150% FPL
      const liheapLimit = baseFPL * 1.5 / 12;
      const liheapEligible = income <= liheapLimit;
      const liheapBenefit = liheapEligible ? 85 : 0;

      // Medicare: for adults 65+ (monthly value estimate)
      const medicareEligible = isElderly;
      const medicareBenefit = medicareEligible ? (adultsOver65 || 0) * 820 : 0;

      // Meals on Wheels (mealProgram): for elderly, income-eligible
      const mealProgramEligible = isElderly && income <= (baseFPL * 1.5 / 12);
      const mealProgramBenefit = mealProgramEligible ? 120 : 0;

      // EITC: requires earned income, phases out — ALL ANNUAL values (2025 per Rev. Proc. 2024-40)
      const eitcLimits = { 0: 19104, 1: 50434, 2: 57310, 3: 61555 };
      const mfjAdjs = { 0: 7110, 1: 7120, 2: 7120, 3: 7120 };
      const mfjAdj = adults > 1 ? (mfjAdjs[Math.min(children, 3)] || 7120) : 0;
      const eitcLimit = (eitcLimits[Math.min(children, 3)] || 61555) + mfjAdj;
      const eitcMaxes = { 0: 649, 1: 4328, 2: 7152, 3: 8046 };
      const eitcMaxForFamily = eitcMaxes[Math.min(children, 3)] || 8046;
      // EITC requires EARNED income (26 USC 32(c)(2)): none for retirement income,
      // half for mixed retirement/wage households (matching the SNAP/CalWORKs split).
      // Phase-out still runs on total income (greater-of-AGI rule). [Audit v6 M3]
      const eitcEarnedAnnual = incomeSource === "retirement" ? 0 : incomeSource === "mixed" ? annualIncome * 0.5 : annualIncome;
      const eitcEligible = !mixedStatus && eitcEarnedAnnual > 0 && annualIncome <= eitcLimit;

      // EITC phase-in / plateau / phaseout calculation (2025 per Rev. Proc. 2024-40)
      let eitcBenefit = 0;
      if (eitcEligible) {
        const eitcPhaseInRate = { 0: 0.0765, 1: 0.34, 2: 0.40, 3: 0.45 };
        const eitcPhaseoutStart = { 0: 10620, 1: 23350, 2: 23350, 3: 23350 };
        const eitcPhaseoutRate = { 0: 0.0765, 1: 0.1598, 2: 0.2106, 3: 0.2106 };
        const childKey = Math.min(children, 3);
        const piRate = eitcPhaseInRate[childKey] || 0.45;
        const startPt = (eitcPhaseoutStart[childKey] || 23350) + mfjAdj;
        const rate = eitcPhaseoutRate[childKey] || 0.2106;
        // Phase-in: credit ramps up from $0 to max as income rises to earned income amount
        const phaseInCredit = Math.min(eitcMaxForFamily, Math.round(eitcEarnedAnnual * piRate));
        if (annualIncome <= startPt) {
          eitcBenefit = phaseInCredit;
        } else {
          // Credit is the LESSER of the phase-in amount and the phase-out amount —
          // matters when earned income < AGI (mixed retirement/wage households).
          eitcBenefit = Math.max(0, Math.min(phaseInCredit, Math.round(eitcMaxForFamily - (annualIncome - startPt) * rate)));
        }
      }

      // CTC: $2,200/child — ALL ANNUAL values
      // Phaseout: $50 reduction per $1,000 over $400,000 (MFJ) or $200,000 (single)
      const ctcPhaseoutThreshold = adults > 1 ? 400000 : 200000;
      const ctcFullCredit = children * 2200;
      const ctcAfterPhaseout = Math.max(0, ctcFullCredit - Math.max(0, Math.ceil((annualIncome - ctcPhaseoutThreshold) / 1000) * 50));
      // CTC via the embedded verified engine: nonrefundable portion (against computed
      // federal liability, TY2025 standard deduction and brackets) + refundable ACTC
      // (15% of earnings over $2,500, capped $1,700/child). Fixes the v2 seam where
      // only the refundable portion was stored, understating CTC for families with
      // tax liability. SSN rules per OBBBA (ITIN filers excluded).
      const ctcRes = EngineAdapter.ctc({ annualIncome, earnedAnnual: eitcEarnedAnnual, adults, children, mixedStatus });
      const ctcEligible = ctcRes.eligible && children > 0;
      const ctcAnnual = ctcRes.total;

      const result = {
        snap: { eligible: snapEligible, default: Math.round(snapBenefit), min: 0, max: snapMax, note: snapEligible ? "" : "Income exceeds SNAP limits for your household size" },
        medicaid: { eligible: medicaidEligible, default: medicaidEligible ? medicaidTotal : 0, min: 0, max: (adults + children) * 600, note: !medicaidEligible && mixedStatus ? "Mixed-status parents are ineligible for Medicaid" : !medicaidEligible ? "Income exceeds 138% FPL" : medicaidEligible && mixedStatus ? "US-citizen children qualify; parents are ineligible" : "" },
        chip: { eligible: chipEligible, default: Math.round(chipBenefit), min: 0, max: children * 340, note: chipEligible ? "" : children === 0 ? "No children in household" : childMedicaidEligible ? "Children covered through Medicaid" : "Income exceeds 200% FPL" },
        tanf: { eligible: tanfEligible, default: Math.round(tanfBenefit), min: 0, max: Math.round(tanfBenefit * 1.5), note: tanfEligible ? "" : mixedStatus ? "Mixed-status families are ineligible" : children === 0 ? "Requires children" : "Income exceeds ~50% FPL" },
        housing: { eligible: housingEligible, default: Math.round(housingBenefit), min: 0, max: Math.round(housingBenefit * 1.5), note: !housingEligible && mixedStatus ? "Mixed-status families are ineligible" : !housingEligible ? "Income exceeds 50% area median income" : "" },
        wic: { eligible: wicEligible, default: Math.round(wicBenefit), min: 0, max: 120, note: wicEligible ? "" : underFiveChildren === 0 ? "Requires child under 5" : "Income exceeds 185% FPL" },
        schoolLunch: { eligible: schoolLunchEligible, default: Math.round(schoolLunchBenefit), min: 0, max: schoolAgeChildren * 130, note: schoolLunchEligible ? "" : schoolAgeChildren === 0 ? "No school-age children (5–18)" : "Income exceeds 130% FPL" },
        liheap: { eligible: liheapEligible, default: Math.round(liheapBenefit), min: 0, max: 120, note: liheapEligible ? "" : "Income exceeds 150% FPL" },
      };

      // Add elderly-specific benefits only if relevant
      if (isElderly) {
        result.medicare = { eligible: medicareEligible, default: medicareBenefit, min: 0, max: (adultsOver65 || 0) * 1200, note: "" };
        result.mealProgram = { eligible: mealProgramEligible, default: mealProgramBenefit, min: 0, max: 180, note: mealProgramEligible ? "" : "Income exceeds 150% FPL" };
      }

      // Tax credits — stored as ANNUAL values
      result.eitc = { eligible: eitcEligible, default: eitcBenefit, min: 0, max: eitcMaxForFamily, note: eitcEligible ? "" : mixedStatus ? "ITIN filers are ineligible for EITC" : children === 0 ? "Childless EITC is very small; requires very low income" : annualIncome > eitcLimit ? "Annual income exceeds EITC limit (" + formatMoney(eitcLimit) + ")" : "Not eligible", isAnnual: true };
      result.ctc = { eligible: ctcEligible, default: ctcAnnual, min: 0, max: children * 1700, note: ctcEligible ? "" : mixedStatus ? "ITIN filers are ineligible under OBBB" : children === 0 ? "Requires children" : ctcAfterPhaseout <= 0 ? "Income exceeds CTC phaseout threshold (" + formatMoney(ctcPhaseoutThreshold) + ")" : "Requires children and SSN", isAnnual: true };

      // Fully undocumented override: zero out all programs that require qualified immigration status
      // Only WIC and school lunch don't verify status at the federal level
      const isFullyUndocumented = opts.fullyUndocumented || false;
      if (isFullyUndocumented) {
        const undocNote = "Requires qualified immigration status";
        if (result.snap) { result.snap.eligible = false; result.snap.default = 0; result.snap.note = undocNote; }
        if (result.medicaid) { result.medicaid.eligible = false; result.medicaid.default = 0; result.medicaid.note = "Undocumented residents are ineligible for federal Medicaid"; }
        if (result.childMedicaid) { result.childMedicaid.eligible = false; result.childMedicaid.default = 0; result.childMedicaid.note = "Undocumented children are ineligible for federal Medicaid (Medi-Cal covers them in CA)"; }
        if (result.chip) { result.chip.eligible = false; result.chip.default = 0; result.chip.note = undocNote; }
        if (result.tanf) { result.tanf.eligible = false; result.tanf.default = 0; result.tanf.note = undocNote; }
        if (result.housing) { result.housing.eligible = false; result.housing.default = 0; result.housing.note = undocNote; }
        if (result.liheap) { result.liheap.eligible = false; result.liheap.default = 0; result.liheap.note = undocNote; }
        if (result.eitc) { result.eitc.eligible = false; result.eitc.default = 0; result.eitc.note = "Requires SSN for filer"; }
        if (result.ctc) { result.ctc.eligible = false; result.ctc.default = 0; result.ctc.note = "Requires SSN for child and filer"; }
        if (result.medicare) { result.medicare.eligible = false; result.medicare.default = 0; result.medicare.note = undocNote; }
        if (result.mealProgram) { result.mealProgram.eligible = false; result.mealProgram.default = 0; result.mealProgram.note = undocNote; }
        // WIC and schoolLunch remain — they don't verify immigration status
      }

      return result;
    }

    function calculateCAEligibility(income, adults, children, childrenAges, mixedStatus, adultsOver65, options, federalResult) {
      const opts = options || {};
      const fullyUndocumented = opts.fullyUndocumented || false;
      const members = adults + children;
      const annualIncome = income * 12;
      const baseFPL = calculateFPL(members);
      const underFiveChildren = (childrenAges || []).filter(a => a < 5).length;
      const isElderly = (adultsOver65 || 0) > 0;
      const calworksRegion = opts.calworksRegion || 1;

      const result = {};

      // CalWORKs: CA's TANF — higher grants, broader eligibility
      // Eligibility: families with children, income below MBSAC (~75-80% FPL for CA, more generous than federal 50%)
      // CA does not exclude based on immigration status for children; parents need legal status or meet exemptions
      // CalWORKs via the embedded verified engine — MAP per ACL 26-66 (Oct 1, 2026,
      // +1.8% per AB 152; the previously assumed July 2025 +5% increase never
      // occurred). Grant = MAP − Net Nonexempt Income with
      // the $600 + 50% earned income disregard (ACL 21-130) — benefits taper to exit
      // around 2×MAP+$600 instead of a hard stop at 75% FPL. Mixed-status families:
      // citizen children form a child-only AU with parental income deemed after
      // disregards and an MBSAC-differential allocation (MPP 44-133.2, approximation).
      const cwEarned = (opts.incomeSource || "employment") === "retirement" ? 0 : (opts.incomeSource === "mixed" ? income * 0.5 : income);
      const cwRes = EngineAdapter.calworks({
        adults, children, childrenAges, isElderly, mixedStatus, fullyUndocumented,
        earnedMonthly: cwEarned, unearnedMonthly: income - cwEarned,
        region: calworksRegion === 2 ? 'r2' : 'r1',
      });
      const calworksEligible = cwRes.eligible;
      const calworksAmount = cwRes.grant;
      const federalTanf = (federalResult && federalResult.tanf) ? federalResult.tanf.default : 0;
      const calworksAddon = calworksEligible ? Math.max(0, calworksAmount - federalTanf) : 0;
      result.calworks = {
        eligible: calworksEligible,
        default: calworksAddon,
        fullAmount: calworksAmount,
        replacesProgram: "tanf",
        note: calworksEligible ? (mixedStatus ? "Child-only CalWORKs grant of " + formatMoney(calworksAmount) + "/mo \u2014 the US-citizen children qualify; part of the parents' income counts against the grant (estimated; county practices vary)" : "CalWORKs provides " + formatMoney(calworksAmount) + "/mo (grant = MAP \u2212 countable income; replaces federal TANF)") : children === 0 ? "Requires children" : "Earnings exceed CalWORKs exit point (grant tapers to $0)",
        isAnnual: false,
      };

      // Medi-Cal full-scope expansion: as of Jan 2024, ALL income-eligible Californians qualify
      // regardless of immigration status. This is HUGE for mixed-status families.
      // Income limit: 138% FPL for adults, 266% FPL for children
      // NOTE: Starting Jan 2026, new enrollment freeze for undocumented adults (but existing enrollees keep coverage)
      // DHCS rounded monthly chart (ACWDL 26-01), as in the engine. [Dec 2026 audit F-03]
      const medicalLimits = EngineAdapter.medicalLimits(members);
      const medicalAdultLimit = medicalLimits.adult138;
      const medicalChildLimit = medicalLimits.child266;
      // In CA, even undocumented adults can get Medi-Cal (unlike federal Medicaid)
      const medicalAdultEligible = income <= medicalAdultLimit; // No immigration status check!
      const medicalChildEligible = children > 0 && income <= medicalChildLimit;
      // Calculate the ADDITIONAL coverage CA provides beyond federal Medicaid
      const federalMedicaidValue = (federalResult && federalResult.medicaid) ? federalResult.medicaid.default : 0;
      const fullMedicalValue = (medicalAdultEligible ? adults * 450 : 0) + (medicalChildEligible ? children * 300 : 0);
      const medicalAddon = Math.max(0, fullMedicalValue - federalMedicaidValue);
      // For fully undocumented families, Medi-Cal IS their only health coverage (no federal Medicaid at all)
      // For mixed-status, it's the addon for parents excluded from federal Medicaid
      // For documented families, federal Medicaid already covers them
      const medicalIsOnlyCoverage = fullyUndocumented;
      const medicalDisplayValue = medicalIsOnlyCoverage ? fullMedicalValue : medicalAddon;
      result.medicalExpansion = {
        eligible: medicalDisplayValue > 0 && (mixedStatus || fullyUndocumented),
        default: medicalDisplayValue,
        note: fullyUndocumented
          ? "Medi-Cal is this family's ONLY health coverage. California expanded full-scope Medi-Cal to all income-eligible adults regardless of immigration status in January 2024. New enrollment for undocumented adults (19+) was frozen January 2026. Children under 19 can still enroll."
          : mixedStatus
            ? "Medi-Cal covers ALL income-eligible residents regardless of immigration status — parents who are excluded from federal Medicaid can get full coverage in California"
            : "Federal Medicaid already covers this household; Medi-Cal provides equivalent coverage",
        isAnnual: false,
      };

      // CalEITC + YCTC: state tax credits that stack on federal EITC
      // CRITICAL: ITIN filers ARE eligible — this is the key differentiator for mixed-status families
      // CalEITC + YCTC via the embedded verified engine: exact FTB 2025 3514 lookup
      // table (658 rows, $50 bands) — replaces the previous flat-max-to-$27,425 model,
      // which was the YCTC's architecture, not CalEITC's. YCTC now phases out at
      // $21.71 per $100 of earned income over $27,425 (FTB 3514 Lines 25–27).
      // CalEITC/YCTC require CA EARNED income (FTB): none for retirement, half for
      // mixed income. AGI lookup still uses total income. [Audit v6 M3]
      const caEarnedAnnual = (opts.incomeSource || "employment") === "retirement" ? 0 : opts.incomeSource === "mixed" ? annualIncome * 0.5 : annualIncome;
      const calCredits = EngineAdapter.caleitcYctc({ annualEarned: caEarnedAnnual, agi: annualIncome, children, childrenAges });
      const caleitcEligible = annualIncome > 0 && annualIncome <= 32900;
      const caleitcAmount = calCredits.caleitc;
      const yctcAmount = calCredits.yctc;
      const totalCalCredits = caleitcAmount + yctcAmount;
      result.caleitc = {
        eligible: caleitcEligible && totalCalCredits > 0,
        default: totalCalCredits,
        caleitcPortion: caleitcAmount,
        yctcPortion: yctcAmount,
        note: caleitcEligible ? (mixedStatus ? "ITIN filers ARE eligible for CalEITC and YCTC — unlike federal EITC" : "California tax credits that stack on top of federal EITC") : annualIncome > 32900 ? "Annual income exceeds $32,900 CalEITC limit" : "Requires earned income",
        isAnnual: true,
      };

      // CFAP: state-funded food assistance for qualified immigrants ineligible for federal SNAP
      // Covers: LPRs < 5 years, parolees, conditional entrants, trafficking victims, U-visa holders
      // Does NOT cover undocumented immigrants (except age 55+ starting Oct 2027)
      // Benefits equal CalFresh/SNAP amounts
      // For mixed-status: the undocumented parents do NOT qualify for CFAP
      // But lawfully present immigrants who are excluded from SNAP can get CFAP
      const cfapEligible = false; // Simplified: most mixed-status families with undocumented parents don't qualify
      // In a more nuanced model, we'd check specific immigration subcategories
      result.cfap = {
        eligible: cfapEligible,
        default: 0,
        note: "CFAP covers lawfully present immigrants ineligible for federal SNAP (e.g., LPRs under 5 years). It does not cover undocumented immigrants except those 55+ (starting Oct 2027).",
        isAnnual: false,
      };

      // CAPI: state SSI equivalent for aged/blind/disabled non-citizens ineligible for SSI due to immigration status
      const capiEligible = isElderly && mixedStatus && income <= (baseFPL * 0.75 / 12);
      const capiAmount = capiEligible ? (adults > 1 && (adultsOver65 || 0) > 1 ? CAPI_COUPLE : CAPI_INDIVIDUAL) : 0;
      result.capi = {
        eligible: capiEligible,
        default: capiAmount,
        note: capiEligible ? "State-funded cash aid for aged/disabled non-citizens ineligible for federal SSI" : !isElderly ? "Requires adults 65+ or disabled" : !mixedStatus ? "For non-citizens ineligible for federal SSI" : "Income too high",
        isAnnual: false,
      };

      // CARE/FERA: utility rate discounts
      // CARE: 32.5% off electric for income ≤ limits; FERA: 18% for slightly higher
      const careLimit = CARE_INCOME_LIMITS[Math.min(members, 8)] || 111440;
      const careEligible = annualIncome <= careLimit;
      // Estimate monthly savings: average CA electric bill ~$150-200, so 32.5% = ~$50-65
      const careSavings = careEligible ? 55 : 0; // Conservative estimate of monthly savings
      result.careDiscount = {
        eligible: careEligible,
        default: careSavings,
        note: careEligible ? "32.5% discount on electricity bills through CARE program" : "Household income exceeds CARE limits",
        isAnnual: false,
      };

      // CA childcare subsidies: beyond federal CCDF
      // Families up to 85% SMI (~$70K for family of 4); fees eliminated below 75% SMI
      // Estimate additional subsidy value
      const hasYoungChildren = underFiveChildren > 0 || (childrenAges || []).some(a => a < 13);
      // CA childcare subsidies require qualified immigration status for parents
      const caChildcareEligible = hasYoungChildren && annualIncome <= 70000 && !fullyUndocumented; // Approximate 85% SMI for family of 4
      const caChildcareSavings = caChildcareEligible ? (underFiveChildren > 0 ? 350 : 200) : 0;
      result.caChildcare = {
        eligible: caChildcareEligible && caChildcareSavings > 0,
        default: caChildcareSavings,
        note: fullyUndocumented ? "CA childcare subsidies require qualified immigration status for parents" : caChildcareEligible ? "CA subsidized childcare — families below 75% state median income pay no fees" : "Income exceeds CA childcare subsidy threshold",
        isAnnual: false,
      };

      return result;
    }

    function applyCALayer(household, region, opts) {
      // Enrollment status: "all" = whole family, "children-only" = kids but not parents, "none" = nobody
      // null means unanswered — default to "all" (assume enrolled for presets that don't ask)
      const medicalEnrollment = (opts && opts.medicalEnrolledPreFreeze != null)
        ? opts.medicalEnrolledPreFreeze
        : "all";
      // CalWORKs take-up: mixed-status families default to NOT applied (documented
      // low take-up — chilling effect, verification burden, county inconsistency).
      // All other households default to enrolled (prior behavior).
      const calworksApplied = (opts && opts.calworksApplied != null)
        ? opts.calworksApplied
        : !household.mixedStatus;
      // Household composition. Presets carry theirs in HOUSEHOLDS; custom households
      // store age bands, which map to a representative age.
      const comp = household.isCustom
        ? { adults: household.adults, children: household.children, childrenAges: (household.childrenAges || []).map(a => a === "under5" ? 3 : a === "5-12" ? 9 : 15), adultsOver65: household.adultsOver65 || 0 }
        : { adults: household.adults || 1, children: household.children || 0, childrenAges: household.childrenAges || [], adultsOver65: household.adultsOver65 || 0 };

      const calworksRegion = (region && region.calworksRegion) || 1;
      const incomeMult = (region && region.incomeMult) || 1.0;

      // Adjust income for CA wage levels (preset households only — custom users set their own)
      // Undocumented and mixed-status workers get a PARTIAL income multiplier:
      // market forces (cost of living, competition for labor) push wages up even in cash-pay
      // arrangements, but wage theft, lack of labor protections, and exploitation mean they
      // capture only ~50% of the regional wage premium that documented workers receive.
      // This ensures ~900k Bay Area CalEITC-qualifying households are represented.
      const isUndocWorker = household.mixedStatus || household.fullyUndocumented;
      // Social Security does not vary by metro — no wage multiplier on retirement
      // income. [Audit v6 M2]
      const effectiveMult = household.isCustom ? 1.0
        : household.incomeSource === "retirement" ? 1.0
        : isUndocWorker ? (1.0 + (incomeMult - 1.0) * 0.5)  // 50% of premium
        : incomeMult;
      const adjustedIncome = Math.round(household.monthlyIncome * effectiveMult);

      // Preset households: recompute the income-tested federal rows at the same
      // CA-adjusted income the California programs use, and at the sub-region's
      // adjusted costs (same rounding as adjustExpenses). Before this, CalFresh, EITC
      // and CTC stayed at their national-income values while the income on screen
      // rose. housing and childMedicaid stay curated, as in the load-time
      // regeneration. Custom households set their own income and are not recomputed.
      // [Dec 2026 audit F-01; closes July audit M1]
      let fedBenefits = household.benefits;
      let fedCredits = household.annualCredits;
      if (!household.isCustom) {
        const housingMult = (region && region.housingMult) || 1.0;
        const otherMult = (region && region.otherMult) || 1.0;
        const exp = household.expenses || {};
        const caCost = (key) => Math.round((exp[key] || 0) * (key === "housing" ? housingMult : otherMult));
        const fedRes = calculateEligibility(adjustedIncome, comp.adults, comp.children, comp.childrenAges,
          !!household.mixedStatus, comp.adultsOver65, {
            incomeSource: household.incomeSource || "employment",
            childcareCost: caCost("childcare"),
            housingCost: caCost("housing"),
            medicalCost: caCost("healthcare") + caCost("medications"),
            fullyUndocumented: !!household.fullyUndocumented,
            caMonthlyChart: true,
          });
        const FED_SKIP = { housing: true, childMedicaid: true };
        fedBenefits = { ...household.benefits };
        Object.keys(fedBenefits).forEach(k => {
          if (FED_SKIP[k]) return;
          if (fedRes[k]) fedBenefits[k] = fedRes[k].default;
        });
        if (household.annualCredits) {
          fedCredits = { ...household.annualCredits };
          const before = household.annualCredits;
          if (fedRes.eitc && "eitc" in before && fedRes.eitc.default !== before.eitc) {
            fedCredits.eitc = fedRes.eitc.default;
            fedCredits.eitcNote = fedCredits.eitc < before.eitc
              ? "Federal EITC calculated at this region's wages. At this income the family is in the phaseout range, so the credit is below the maximum. EITC is fully refundable."
              : "Federal EITC calculated at this region's wages. EITC is fully refundable.";
          }
          if (fedRes.ctc && "ctc" in before && fedRes.ctc.default !== before.ctc) {
            fedCredits.ctc = fedRes.ctc.default;
            fedCredits.ctcNote = "CTC is $2,200 per child, calculated at this region's wages. Part of it offsets the federal income tax the family owes. The rest comes back as the refundable Additional Child Tax Credit (ACTC): 15% of earnings over $2,500, up to $1,700 per child.";
          }
        }
      }

      // Build a minimal federal result object for the CA function
      const federalResult = {
        tanf: { default: fedBenefits.tanf || 0 },
        // Include children's coverage so the Medi-Cal "expansion addon" is the value
        // of coverage the state adds BEYOND all federal Medicaid rows. [Audit v6 H1]
        medicaid: { default: (fedBenefits.medicaid || 0) + (fedBenefits.childMedicaid || 0) },
      };

      const caElig = calculateCAEligibility(
        adjustedIncome,
        comp.adults,
        comp.children,
        comp.childrenAges,
        household.mixedStatus,
        comp.adultsOver65,
        { calworksRegion, incomeSource: household.incomeSource || "employment", fullyUndocumented: household.fullyUndocumented || false },
        federalResult
      );

      // Build the enhanced household with CA-adjusted income
      const enhanced = { ...household, caState: true };
      if (!household.isCustom && effectiveMult !== 1.0) {
        enhanced.monthlyIncome = adjustedIncome;
        enhanced.originalIncome = household.monthlyIncome;
        enhanced.caIncomeMult = effectiveMult;
      }
      const caBenefits = {};
      const caAnnualCredits = {};

      // Gate Medi-Cal based on enrollment status
      // "all" = full family coverage, "children-only" = kids covered but not adults, "none" = nobody enrolled
      if (medicalEnrollment !== "all" && (household.mixedStatus || household.fullyUndocumented)) {
        if (caElig.medicalExpansion && caElig.medicalExpansion.eligible) {
          if (medicalEnrollment === "children-only" && comp.children > 0) {
            // Mixed-status: the citizen children's coverage is FEDERAL childMedicaid and
            // already sits in household.benefits — the CA addon is $0, not a duplicate
            // children x $300. Fully undocumented children have no federal row, so the
            // CA value stands. [Audit v6 H1]
            const childrenOnlyValue = household.fullyUndocumented ? comp.children * 300 : 0;
            caElig.medicalExpansion = { ...caElig.medicalExpansion, default: childrenOnlyValue, note: "Only the children are enrolled in Medi-Cal. The parents never applied — the enrollment freeze means they can no longer get full-scope coverage. They qualify for restricted-scope (emergency) Medi-Cal only." };
          } else {
            // "none" — nobody enrolled, or "children-only" with no children
            caElig.medicalExpansion = { ...caElig.medicalExpansion, eligible: false, default: 0, note: "No one in this family enrolled in Medi-Cal. The adults can no longer apply for full-scope coverage after the January 2026 freeze. They qualify for restricted-scope (emergency) Medi-Cal only — ER visits and emergency dental, initiated by hospital billing." };
          }
        }
      }

      Object.entries(caElig).forEach(([key, val]) => {
        if (val.eligible && val.default > 0) {
          if (val.isAnnual) {
            caAnnualCredits[key] = val.default;
          } else {
            caBenefits[key] = val.default;
          }
        }
      });

      // Merge monthly CA benefits into household benefits
      enhanced.benefits = { ...fedBenefits, ...caBenefits };
      enhanced.caBenefits = caBenefits;

      // "No one enrolled" means no child is enrolled either. Qualifying for
      // Medicaid is not the same as having it: a family has to apply. So a
      // mixed-status household that answers "none" has no children's Medicaid
      // row, just as the answer removes coverage for a fully undocumented
      // household above. Unanswered, "all" and "children-only" keep the row.
      if (medicalEnrollment === "none" && household.mixedStatus) {
        delete enhanced.benefits.childMedicaid;
        // The note must not list children's Medicaid as something the family receives.
        if (household.baselineNote) {
          enhanced.baselineNote = household.baselineNote.replace(
            "What they receive flows through their citizen children: their share of CalFresh, children\u2019s Medicaid, school meals, and WIC.",
            "What they receive flows through their citizen children: their share of CalFresh, school meals and WIC.");
        }
      }

      // Merge annual credits
      enhanced.annualCredits = { ...fedCredits, ...caAnnualCredits };
      enhanced.caAnnualCredits = caAnnualCredits;

      // CalWORKs replaces TANF — but the grant is only COUNTED if the family has
      // actually applied. For mixed-status households the default is "never applied":
      // the child-only entitlement is real, take-up is not. Unclaimed grants surface
      // on the results screen as an unclaimed entitlement instead of income.
      if (caElig.calworks && caElig.calworks.eligible) {
        if (calworksApplied) {
          enhanced.benefits.tanf = caElig.calworks.fullAmount;
          delete enhanced.benefits.calworks; // don't double-count — CalWORKs IS the TANF payment in CA
          delete enhanced.caBenefits.calworks; // [Audit v6 H3] one display row, via calworksBoost below
          enhanced.caBenefits.calworksBoost = caElig.calworks.default;
        } else {
          delete enhanced.benefits.calworks;
          delete enhanced.caBenefits.calworks;
          enhanced.calworksUnclaimed = {
            amount: caElig.calworks.fullAmount,
            note: "This is an estimate — the exact amount depends on how the county counts the parents' income, and county practices vary",
          };
        }
      }

      // Store the CA eligibility details and enrollment status for the UI
      enhanced.caEligibility = caElig;
      enhanced.medicalEnrollment = medicalEnrollment;

      return enhanced;
    }


    // ─── Preset regeneration (engine-verified build) ─────────────────────
    // Preset benefit values were previously hardcoded and had drifted from any rule
    // set. They are now computed at load through the same engine-backed eligibility
    // path custom households use. 'housing' is intentionally NOT regenerated: the
    // app's 50%-AMI proxy is too crude for CA and would zero two presets; flagged
    // for the v4 TTP-based housing model. childMedicaid preset values are likewise
    // preserved (disability-waiver and mixed-status narratives).
    (function regeneratePresetsFromEngine() {
      const SKIP = { housing: true, childMedicaid: true };
      HOUSEHOLDS.forEach(hh => {
        // Composition comes from the household itself.
        const c = { adults: hh.adults, children: hh.children, childrenAges: hh.childrenAges, adultsOver65: hh.adultsOver65, incomeSource: hh.incomeSource || "employment" };
        const e = hh.expenses || {};
        const res = calculateEligibility(hh.monthlyIncome, c.adults, c.children, c.childrenAges,
          !!hh.mixedStatus, c.adultsOver65, {
            incomeSource: c.incomeSource,
            childcareCost: e.childcare || 0,
            housingCost: e.housing || 0,
            medicalCost: (e.healthcare || 0) + (e.medications || 0),
            fullyUndocumented: !!hh.fullyUndocumented,
          });
        Object.keys(hh.benefits).forEach(k => {
          if (SKIP[k]) return;
          if (res[k]) hh.benefits[k] = res[k].default;
        });
        if (hh.annualCredits) {
          if (res.eitc && "eitc" in hh.annualCredits) hh.annualCredits.eitc = res.eitc.default;
          if (res.ctc && "ctc" in hh.annualCredits) hh.annualCredits.ctc = res.ctc.default;
        }
        hh._engineRegenerated = true;
      });
      // Ramirez baseline stability: recompute from engine-backed benefits via the
      // app's own scoring function (was hardcoded 30 around stale benefit values).
      if (typeof calculateBaselineQuality === "function") {
        const rz = HOUSEHOLDS.find(h => h.id === "mixed-status");
        if (rz) {
          rz.baselineQuality = Math.round(calculateBaselineQuality(
            rz.monthlyIncome, getCashBenefitTotal(rz.benefits), getExpenseTotal(rz.expenses),
            true, false, "employment", false));
        }
      }
    })();
    // __END_ENGINE_REGEN__

    function estimateExpenses(adults, children, hasChildcare, fullyUndocumented) {
      const childrenUnderFive = hasChildcare ? Math.min(children, 2) : 0; // Cap at 2 for childcare calculation
      // Fully undocumented families compress spending radically — shared rooms, no car,
      // no formal childcare, community-sourced clothing, Medi-Cal covers healthcare
      if (fullyUndocumented) {
        return {
          housing: Math.max(650, 750 + (adults + children - 3) * 100), // renting rooms, not apartments
          food: adults * 180 + children * 120, // cooking from scratch, employer meals, food banks
          healthcare: 0, // Medi-Cal covers everything
          transportation: 100 + Math.max(0, adults - 1) * 30, // buses, bikes — no car
          childcare: 0, // informal networks, no formal childcare access
          utilities: 0, // typically included in room rent
          clothing: adults * 10 + children * 10, // donations, hand-me-downs, thrift
          phone: 40, // prepaid, shared plans
          remittances: 150, // obligation to family abroad
          other: 40,
        };
      }
      return {
        housing: Math.max(750, 1150 + (adults + children - 3) * 200),
        food: adults * 250 + children * 180,
        healthcare: 45 + (adults + children) * 20,
        transportation: 280 + Math.max(0, adults - 1) * 50,
        childcare: childrenUnderFive * 400,
        utilities: 150 + (adults + children) * 20,
        clothing: adults * 40 + children * 35,
        phone: 55,
        other: 100,
      };
    }

    function calculateBaselineQuality(income, cashBenefits, expenses, mixedStatus, isElderly, incomeSource, fullyUndocumented) {
      const totalCash = income + cashBenefits;
      const expenseTotal = typeof expenses === 'number' ? expenses : getExpenseTotal(expenses);
      const ratio = expenseTotal > 0 ? totalCash / expenseTotal : 0;

      // Continuous scale with interpolation — score reflects real financial cushion
      let base;
      if (ratio >= 3.0) base = 95;
      else if (ratio >= 2.0) base = Math.round(85 + (ratio - 2.0) * 10);     // 85–95
      else if (ratio >= 1.5) base = Math.round(72 + (ratio - 1.5) * 26);     // 72–85
      else if (ratio >= 1.3) base = Math.round(63 + (ratio - 1.3) * 45);     // 63–72
      else if (ratio >= 1.15) base = Math.round(55 + (ratio - 1.15) * 53.3); // 55–63
      else if (ratio >= 1.0) base = Math.round(48 + (ratio - 1.0) * 46.7);   // 48–55
      else if (ratio >= 0.85) base = Math.round(38 + (ratio - 0.85) * 66.7); // 38–48
      else if (ratio >= 0.7) base = Math.round(30 + (ratio - 0.7) * 53.3);   // 30–38
      else base = Math.max(20, Math.round(20 + ratio * 14.3));                // 20–30

      if (mixedStatus) base = Math.max(20, base - (fullyUndocumented ? 12 : 8));
      // Full elderly penalty for fixed income, smaller for mixed, none for employment
      if (isElderly) {
        const elderlyPenalty = incomeSource === "retirement" ? 3 : incomeSource === "mixed" ? 1 : 0;
        base = Math.max(20, base - elderlyPenalty);
      }
      return Math.min(97, base);
    }

    // Equals the "skip preventive care and checkups" tradeoff
    // (TRADEOFF_OPTIONS.healthcare, skip-checkups: severity 2 x 4 points).
    const UNINSURED_CHILDREN_PENALTY = 8;

    // The points taken off the starting score when no child is enrolled in
    // Medi-Cal: a California-mode household with children whose answer to the
    // Medi-Cal question is "No one enrolled". These are the same households
    // for which applyCALayer acts on that answer. Otherwise 0.
    function uninsuredChildrenPenalty(hh) {
      const applies = hh.caState === true
        && hh.medicalEnrollment === "none"
        && (hh.mixedStatus || hh.fullyUndocumented)
        && hh.children > 0;
      return applies ? UNINSURED_CHILDREN_PENALTY : 0;
    }

    // The stability score a run starts from. In California mode the state's
    // safety net adds a small buffer: 2 points for each California benefit row
    // above $0, capped at 8. The result never goes above 97.
    // When no child in the family has health coverage, the run starts 8 points
    // lower (Minh, December 2, 2026; California mode only). The penalty comes
    // off after the 97 cap, once, at the start, and the score never goes below 0.
    function calculateStartingScore(hh, caState) {
      const bq = hh.baselineQuality || 100;
      const caBonus = caState ? Math.min(8, Object.keys(hh.caBenefits || {}).filter(k => (hh.caBenefits[k] || 0) > 0).length * 2) : 0;
      return Math.max(0, Math.min(97, bq + caBonus) - uninsuredChildrenPenalty(hh));
    }

    function generateCustomStory(config) {
      const { name, adults, children, income, mixedStatus, fullyUndocumented, childrenAges, adultsOver65, incomeSource, hasDisabledChild } = config;
      const isElderly = (adultsOver65 || 0) > 0;
      const isFixedIncome = isElderly && incomeSource === "retirement";
      const isMixedIncome = isElderly && incomeSource === "mixed";
      const elderlySuffix = isElderly ? ` (${adultsOver65} age 65 or older)` : "";
      const isSingle = adults === 1;
      const isChildless = children === 0;

      // Build household description
      let story = "";
      if (isChildless) {
        if (isSingle) {
          story = `${name} is a single-adult household${elderlySuffix}. `;
        } else {
          story = `${name} is a household of ${adults} adults${elderlySuffix}. `;
        }
      } else {
        const childMsg = children === 1 ? "1 child" : `${children} children`;
        story = `${name} is a household of ${adults} adult${adults === 1 ? "" : "s"}${elderlySuffix} and ${childMsg}. `;
        const ages = (childrenAges || []).map(a => a === "under5" ? "under 5" : a === "5-12" ? "5-12" : "13-17");
        if (ages.length > 0) story += `The children are ages ${ages.join(", ")}. `;
        if (hasDisabledChild) story += `${children === 1 ? "The child has" : "At least one child has"} a disability and receives therapy and support services through Medicaid via a disability waiver. `;
      }

      // Add income/work context
      if (isFixedIncome) {
        if (isSingle) {
          story += `This individual is retired and lives on a fixed income of ${formatMoney(income)}/month from Social Security and/or pensions. `;
        } else {
          story += `They are retired and live on a combined fixed income of ${formatMoney(income)}/month from Social Security and/or pensions. `;
        }
      } else if (isMixedIncome) {
        if (isSingle) {
          story += `This individual has a mix of employment wages and retirement income totaling ${formatMoney(income)}/month. `;
        } else {
          story += `This household brings in ${formatMoney(income)}/month from a mix of employment wages and retirement income. `;
        }
      } else if (isElderly) {
        // Elderly but employment income
        if (isSingle) {
          story += `This individual earns ${formatMoney(income)}/month through employment. `;
        } else {
          story += `This household earns a combined ${formatMoney(income)}/month, with at least one working adult. `;
        }
      } else {
        if (isSingle && isChildless) {
          story += `This individual earns ${formatMoney(income)}/month. `;
          if (income < 3000) {
            story += `Every dollar is accounted for — rent, food, transportation, and healthcare leave almost nothing for emergencies. `;
          } else {
            story += `The budget is tight but manageable, with limited room for unexpected expenses. `;
          }
        } else if (isSingle) {
          story += `This single parent earns ${formatMoney(income)}/month while raising ${children === 1 ? "a child" : `${children} children`}. Every month is a balancing act. `;
        } else if (isChildless) {
          story += `They earn a combined ${formatMoney(income)}/month. `;
          if (income < 4000) {
            story += `With two adults on a tight budget, there is little margin for error. `;
          }
        } else {
          story += `They earn a combined ${formatMoney(income)}/month. Both are working and doing their best to provide for their family. `;
        }
      }

      // Build baseline note
      let baselineNote = "";
      if (isFixedIncome) {
        if (isChildless) {
          baselineNote = `This ${isSingle ? "individual lives" : "household lives"} on a fixed income. Social Security and benefits provide basic support, but rising healthcare costs and unexpected expenses create hardship quickly.`;
        } else {
          baselineNote = `This household manages on a fixed income while supporting ${children === 1 ? "a child" : "children"}. Benefits provide essential support, but the margin for emergencies is thin.`;
        }
      } else if (isMixedIncome) {
        if (isChildless) {
          baselineNote = `This ${isSingle ? "individual has" : "household has"} a mix of employment and retirement income. The working income provides some flexibility, but rising costs and the needs of aging members add vulnerability.`;
        } else {
          baselineNote = `This household balances employment wages and retirement income while supporting ${children === 1 ? "a child" : "children"}. The working income helps, but the needs of both younger and older members stretch the budget.`;
        }
      } else if (isElderly) {
        if (isChildless) {
          baselineNote = `Despite having ${isSingle ? "an" : "a"} working-age adult, this household includes ${adultsOver65 === 1 ? "a member" : "members"} over 65 with healthcare needs that add financial pressure.`;
        } else {
          baselineNote = `This household has employment income and includes ${adultsOver65 === 1 ? "an adult" : "adults"} over 65 while supporting ${children === 1 ? "a child" : "children"}. They're working, but the combination of childcare and aging-related costs makes the budget tight.`;
        }
      } else if (isChildless) {
        if (isSingle) {
          baselineNote = `This individual starts at a modest baseline stability level. Current income ${income < 2500 ? "barely covers" : "covers"} basic expenses, but there is little cushion for emergencies like a medical bill or car repair.`;
        } else {
          baselineNote = `This household starts at a modest baseline stability level. Combined income ${income < 4000 ? "barely covers" : "covers"} basic expenses, with limited room for unexpected costs.`;
        }
      } else {
        baselineNote = `This family starts at a modest baseline stability level. With current benefits and income, they can meet basic expenses but have little margin for emergencies.`;
      }

      // Build status note
      const statusNote = fullyUndocumented
        ? `Everyone in ${name} is undocumented. They file taxes with ITINs but have no SSNs. This means the entire family is excluded from most federal safety net programs — SNAP, Medicaid, TANF, housing assistance, and all federal tax credits.`
        : mixedStatus
        ? `${name} files taxes with ITINs because the ${isSingle ? "adult doesn't have" : "parents don't have"} SSNs.${children > 0 ? " Their US-citizen children have SSNs." : ""} This status affects eligibility for several federal programs and tax credits.`
        : undefined;

      // Build income note
      const incomeNote = isSingle
        ? `Monthly earned income: ${formatMoney(income)}`
        : `Combined monthly earned income: ${formatMoney(income)}`;

      return { story, baselineNote, incomeNote, statusNote };
    }

    // Text placed into the summary's HTML is escaped, so a household name or any
    // other value can only ever appear as literal text.
    function escapeHtml(value) {
      return String(value == null ? "" : value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    // Builds the printable summary as an HTML string. Pure: no browser needed.
    //  - expenses: the expense figures the screen shows (already adjusted for the
    //    region). Build Your Own households carry regional expenses, so adjusting
    //    here again would apply the multiplier twice.
    //  - startScore: the first score on the results trajectory.
    //  - generatedOn: the date line, passed in so the output is repeatable.
    function buildSimulationSummaryHtml({ household, region, expenses, startScore, finalBenefits, finalScore, allChoices, skippedRounds, rounds, generatedOn }) {
      const e = escapeHtml;
      const originalTotal = getBenefitTotal(household.benefits);
      const remainingTotal = getBenefitTotal(finalBenefits);
      const totalLost = originalTotal - remainingTotal;
      const percentLost = Math.round((totalLost / (originalTotal || 1)) * 100);
      const allTradeoffs = allChoices.flatMap((cs) => Object.entries(cs).map(([area, oid]) => {
        const opt = (TRADEOFF_OPTIONS[area] || []).find((o) => o.id === oid);
        return opt ? { area, ...opt } : null;
      }).filter(Boolean)).filter((t, i, arr) => arr.findIndex((x) => x.id === t.id) === i);

      const regionName = region && region.id !== "national-avg" ? region.name : "National Average";
      const cashBefore = getCashBenefitTotal(household.benefits);
      const cashAfter = getCashBenefitTotal(finalBenefits);
      const shownExpenses = expenses || (household.isCustom ? household.expenses : adjustExpenses(household.expenses, region));
      const expenseTotal = getExpenseTotal(shownExpenses);
      const startingScore = Math.round(startScore != null ? startScore : household.baselineQuality);
      const generated = generatedOn != null ? generatedOn : new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
      const surplusBefore = household.monthlyIncome + cashBefore - expenseTotal;
      const surplusAfter = household.monthlyIncome + cashAfter - expenseTotal;
      const credits = household.annualCredits || {};
      const creditTotal = (credits.ctc || 0) + (credits.eitc || 0);

      const benefitRows = Object.entries(household.benefits).filter(([,v]) => v > 0).map(([k, v]) => {
        const after = finalBenefits[k] || 0;
        const lost = v - after;
        return `<tr><td style="padding:6px 10px;border-bottom:1px solid #eee;">${e(BENEFIT_NAMES[k] || k)}</td><td style="padding:6px 10px;border-bottom:1px solid #eee;text-align:right;">${formatMoney(v)}</td><td style="padding:6px 10px;border-bottom:1px solid #eee;text-align:right;">${formatMoney(after)}</td><td style="padding:6px 10px;border-bottom:1px solid #eee;text-align:right;color:${lost > 0 ? '#DC2626' : '#059669'};">${lost > 0 ? '\u2212' + formatMoney(lost) : '\u2014'}</td></tr>`;
      }).join("");

      // Map each tradeoff area to the round that caused it
      const roundForArea = {};
      allChoices.forEach((cs, i) => {
        if (i < rounds.length) {
          Object.keys(cs).forEach(area => { roundForArea[area] = rounds[i].title; });
        }
      });

      const tradeoffRows = allTradeoffs.map(t => {
        const sevLabel = { 1: "Low", 2: "Medium", 3: "Severe" };
        const sevColor = { 1: "#CA8A04", 2: "#EA580C", 3: "#DC2626" };
        const roundName = roundForArea[t.area] || "";
        return `<tr><td style="padding:6px 10px;border-bottom:1px solid #eee;">${e(t.label)}${roundName ? `<div style="font-size:10px;color:#9CA3AF;margin-top:2px;">Caused by: ${e(roundName)}</div>` : ''}</td><td style="padding:6px 10px;border-bottom:1px solid #eee;text-align:center;color:${sevColor[t.severity]};font-weight:600;">${sevLabel[t.severity]}</td></tr>`;
      }).join("");

      // Build awareness round impacts (rounds with no direct benefit cut but real consequences)
      const awarenessImpacts = rounds.map((r) => {
        if (!r.isAwarenessRound || !r.getAwarenessContent) return null;
        if (skippedRounds.includes(r.id)) return null;
        if (r.appliesTo && !r.appliesTo(household)) return null;
        const aw = r.getAwarenessContent(household);
        if (!aw) return null;
        let dollarImpact = "";
        if (r.id === "aca-premium-cliff" && household.lostSubsidy) {
          dollarImpact = `Estimated impact: +${formatMoney(household.lostSubsidy)}/month in premiums (${formatMoney(household.lostSubsidy * 12)}/year)`;
        } else if (r.id === "ssn-tax-credits" && household.mixedStatus) {
          const ctcLostAmt = Math.min((household.isCustom ? (household.children || 0) : 3) * 1700, Math.max(0, (household.monthlyIncome * 12 - 2500) * 0.15)); // [Audit v6 H2] computed from displayed income; preset kids = 3 (Ramirez)
          dollarImpact = "Estimated impact: \u2212" + formatMoney(ctcLostAmt) + "/year in lost Child Tax Credits";
        } else if (r.id === "ssn-tax-credits" && household.fullyUndocumented) {
          const caStateCredits = (household.caAnnualCredits && household.caAnnualCredits.caleitc) || 0;
          dollarImpact = caStateCredits > 0
            ? "Never eligible for federal credits. CA CalEITC/YCTC: +" + formatMoney(caStateCredits) + "/year"
            : "Never eligible for any federal tax credits";
        } else if (r.id === "snap-immigration" && (household.mixedStatus || household.fullyUndocumented)) {
          dollarImpact = household.fullyUndocumented
            ? "Impact: Never eligible for SNAP. Chilling effect threatens WIC participation."
            : "Impact: Chilling effect reduces participation among eligible family members";
        }
        return { title: r.title, heading: aw.heading, type: aw.type, dollarImpact, description: r.description, qualityPenalty: aw.qualityPenalty || 0 };
      }).filter(Boolean);

      const awarenessHtml = awarenessImpacts.length > 0 ? `<h2>Additional Policy Impacts</h2>
<p style="font-size:12px;color:#6B7280;margin-bottom:12px;">These policy changes affected this household through premium increases, lost tax credits, or participation barriers \u2014 not captured in the benefit table above.</p>
${awarenessImpacts.map(a => `<div style="border:1px solid ${a.type === 'excluded' ? '#FECACA' : '#BFDBFE'};border-left:4px solid ${a.type === 'excluded' ? '#EF4444' : '#3B82F6'};border-radius:6px;padding:10px 14px;margin-bottom:10px;">
<div style="font-weight:700;font-size:13px;color:#1F2937;margin-bottom:4px;">${e(a.title)}</div>
<div style="font-size:12px;color:#4B5563;">${e(a.heading)}</div>
${a.dollarImpact ? `<div style="font-size:12px;font-weight:600;color:#DC2626;margin-top:4px;">${e(a.dollarImpact)}</div>` : ''}
${a.qualityPenalty > 0 ? `<div style="font-size:11px;color:#9CA3AF;margin-top:2px;">Stability penalty: \u2212${a.qualityPenalty} points</div>` : ''}
</div>`).join("")}` : '';

      const skippedList = skippedRounds.map(rid => {
        const r = rounds.find(x => x.id === rid);
        return r ? `<li style="margin-bottom:4px;">${e(r.title)}</li>` : "";
      }).join("");

      const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Safety Net Simulation Summary \u2014 ${e(household.name)}</title>
<style>
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } .no-print { display: none; } @page { margin: 0.75in; } }
  body { font-family: Arial, Helvetica, sans-serif; color: #1F2937; line-height: 1.5; max-width: 800px; margin: 0 auto; padding: 40px 20px; font-size: 13px; }
  h1 { font-size: 22px; margin: 0 0 4px; } h2 { font-size: 15px; margin: 24px 0 8px; color: #0091AD; border-bottom: 2px solid #0091AD; padding-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0 16px; font-size: 12.5px; }
  th { background: #F3F4F6; padding: 8px 10px; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; border-bottom: 2px solid #D1D5DB; }
  .stat-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 16px 0; }
  .stat-box { border: 1px solid #E5E7EB; border-radius: 8px; padding: 12px; text-align: center; }
  .stat-box .val { font-size: 24px; font-weight: 700; } .stat-box .lbl { font-size: 11px; color: #6B7280; margin-top: 2px; }
  .print-btn { background: #0091AD; color: white; border: none; padding: 10px 24px; border-radius: 6px; font-size: 14px; cursor: pointer; margin-bottom: 24px; }
  .footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid #D1D5DB; font-size: 11px; color: #9CA3AF; }
</style></head><body>
<button type="button" class="print-btn no-print">Save as PDF / Print</button>
<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:16px;">
  <div><h1>${e(household.name)}</h1><p style="color:#6B7280;margin:0;font-size:12px;">${e(household.description)}</p></div>
  <div style="text-align:right;font-size:12px;color:#6B7280;">Region: ${e(regionName)}<br/>Generated: ${e(generated)}</div>
</div>
<div class="stat-grid" style="grid-template-columns:repeat(5,1fr);">
  <div class="stat-box"><div class="val" style="font-size:20px;color:#0091AD;">${startingScore}%</div><div class="lbl">Starting stability</div></div>
  <div class="stat-box"><div class="val" style="font-size:20px;color:${surplusBefore >= 0 ? '#059669' : '#DC2626'};">${surplusBefore >= 0 ? '+' : '\u2212'}${formatMoney(Math.abs(surplusBefore))}</div><div class="lbl">Starting balance / mo</div></div>
  <div class="stat-box"><div class="val" style="font-size:20px;color:#DC2626;">${formatMoney(totalLost)}</div><div class="lbl">Support lost / mo</div></div>
  <div class="stat-box"><div class="val" style="font-size:20px;color:#92400E;">${percentLost}%</div><div class="lbl">Of safety net cut</div></div>
  <div class="stat-box"><div class="val" style="font-size:20px;color:${finalScore > 50 ? '#0091AD' : finalScore > 25 ? '#EA580C' : '#DC2626'};">${Math.round(finalScore)}%</div><div class="lbl">Final stability</div></div>
</div>
<div class="stat-grid" style="grid-template-columns:1fr 1fr;">
  <div class="stat-box"><div class="lbl">Monthly balance BEFORE cuts</div><div class="val" style="font-size:18px;color:${surplusBefore >= 0 ? '#059669' : '#DC2626'};">${surplusBefore >= 0 ? '+' : '\u2212'}${formatMoney(Math.abs(surplusBefore))}</div><div class="lbl">${formatMoney(household.monthlyIncome)} income + ${formatMoney(cashBefore)} cash benefits \u2212 ${formatMoney(expenseTotal)} expenses</div></div>
  <div class="stat-box"><div class="lbl">Monthly balance AFTER cuts</div><div class="val" style="font-size:18px;color:${surplusAfter >= 0 ? '#059669' : '#DC2626'};">${surplusAfter >= 0 ? '+' : '\u2212'}${formatMoney(Math.abs(surplusAfter))}</div><div class="lbl">${formatMoney(household.monthlyIncome)} income + ${formatMoney(cashAfter)} cash benefits \u2212 ${formatMoney(expenseTotal)} expenses</div></div>
</div>
${creditTotal > 0 ? `<p style="font-size:12px;color:#6B7280;text-align:center;margin-top:-8px;">Annual tax credits (CTC/ACTC + EITC): ~${formatMoney(creditTotal)}/year \u2014 not included in monthly balance above.</p>` : credits.ctcNote ? `<p style="font-size:12px;color:#6B7280;text-align:center;margin-top:-8px;">Tax credits: $0 \u2014 ${household.mixedStatus ? 'locked out by SSN requirement (OBBB).' : 'this household is not eligible.'}</p>` : ''}
<h2>Benefit-by-Benefit Breakdown</h2>
<table><thead><tr><th>Program</th><th style="text-align:right;">Before</th><th style="text-align:right;">After</th><th style="text-align:right;">Lost</th></tr></thead><tbody>${benefitRows}</tbody>
<tfoot><tr style="font-weight:700;border-top:2px solid #9CA3AF;"><td style="padding:8px 10px;">Total</td><td style="padding:8px 10px;text-align:right;">${formatMoney(originalTotal)}</td><td style="padding:8px 10px;text-align:right;">${formatMoney(remainingTotal)}</td><td style="padding:8px 10px;text-align:right;color:#DC2626;">\u2212${formatMoney(totalLost)}</td></tr></tfoot></table>
${awarenessHtml}
${tradeoffRows ? `<h2>Tradeoffs This Family Was Forced to Make</h2><table><thead><tr><th>Choice</th><th style="text-align:center;">Severity</th></tr></thead><tbody>${tradeoffRows}</tbody></table>` : ''}
${skippedList ? `<h2>Policies That Did Not Directly Affect This Household</h2><ul style="padding-left:20px;font-size:12.5px;">${skippedList}</ul>` : ''}
<div class="footer">
  <strong>The Safety Net Simulator</strong> \u2014 mBOLDen Change &middot; <a href="https://www.mboldenchange.org/" style="color:#0091AD;">mboldenchange.org</a><br/>
  Data current as of October 2026 (v3.2, engine-verified). Sources: CBO, USDA-FNS, CMS, IRS, FTB, CDSS, KFF, ITEP. Cut percentages are modeled estimates; actual impacts vary by state. Stability scores are illustrative, not predictive.<br/>
  <em>For use in advocacy and education. This is not a predictive tool or benefits calculator.</em>
</div>
</body></html>`;

      return html;
    }

    // Opens the summary in a new window. Returns false when the browser blocked
    // the window, so the page can tell the user.
    function generateSimulationSummary(args) {
      const html = buildSimulationSummaryHtml(args);
      const win = window.open("", "_blank");
      if (!win) return false;
      win.document.write(html);
      win.document.close();
      const printButton = win.document.querySelector(".print-btn");
      if (printButton) printButton.addEventListener("click", () => win.print());
      return true;
    }
    function getEffectiveCutPercent(r, h) { return r.getCutPercent ? r.getCutPercent(h) : r.cutPercent; }

export {
  REGIONS,
  adjustExpenses,
  HOUSEHOLDS,
  POLICY_ROUNDS,
  CA_POLICY_ROUNDS,
  CA_BUFFER_CONFIG,
  getCABufferForRound,
  TRADEOFF_OPTIONS,
  BENEFIT_NAMES,
  CA_SUBREGIONS,
  CARE_INCOME_LIMITS,
  CAPI_INDIVIDUAL,
  CAPI_COUPLE,
  CA_BENEFIT_NAMES,
  SERVICE_COVERAGE_KEYS,
  getBenefitTotal,
  getCashBenefitTotal,
  getExpenseTotal,
  formatMoney,
  calculateFPL,
  calculateEligibility,
  calculateCAEligibility,
  applyCALayer,
  estimateExpenses,
  calculateBaselineQuality,
  calculateStartingScore,
  UNINSURED_CHILDREN_PENALTY,
  uninsuredChildrenPenalty,
  generateCustomStory,
  escapeHtml,
  buildSimulationSummaryHtml,
  generateSimulationSummary,
  getEffectiveCutPercent,
};
