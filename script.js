"use strict";

// ========================================
// dPCR FAS PERFORMANCE & IMPACT DASHBOARD
// ========================================

// IMPORTANT:
// This client-side password gate does not
// securely protect CSV files hosted on
// public GitHub Pages.

const PASSWORD_HASH =
    "7559cf768e8ae8ec47c9260a786c244ea1455177e4a359d755b946ef0a4a26a6";

let commercial = [];
let growth = [];


// ========================================
// FAS TEAM DEFINITIONS
// ========================================

const dpcr = new Set([
    "yotam blech hermoni",
    "zacharia belgacem",
    "daniel yu",
    "julia adams",
    "michael busche",
    "nicole rubin romero"
]);

const foundation = new Set([
    "anna babushkina",
    "ashley adler",
    "drew allen",
    "frank fischinger",
    "joanna plunkitt",
    "megan gallagher",
    "sim winitz",
    "yan ouyang",
    "amanda gonzalez",
    "saliha majdoul"
]);


// ========================================
// COMMERCIAL IMPACT EXCLUSIONS
// ========================================

const exclusions = new Set([
    "Business Closure",
    "Business Closure or Contact Lost",
    "Lost or No Funding",
    "Rejected - no funding"
]);


// ========================================
// OPEN OPPORTUNITY STAGES
// ========================================

const openStages = new Set([
    "universe",
    "above the funnel",
    "enter the funnel",
    "mid funnel",
    "best few - upside",
    "best few - forecastable"
]);


// ========================================
// QIACUITY INSTRUMENTS
// ========================================

const qiacuity = new Set([
    "qiacuity one, 2-plex",
    "qiacuity one, 5-plex",
    "qiacuity four",
    "qiacuity eight",
    "qiacuitydx"
]);


// ========================================
// GENERAL HELPERS
// ========================================

const el = id =>
    document.getElementById(id);


const norm = value =>
    String(value || "")
        .trim()
        .toLowerCase()
        .replace(/[-–—]/g, " ")
        .replace(/\s+/g, " ");


const stage = value =>
    String(value || "")
        .trim()
        .toLowerCase();


const won = value =>
    [
        "order",
        "order partially won"
    ].includes(stage(value));


const lost = value =>
    stage(value) === "lost";


const closed = value =>
    won(value) || lost(value);


const opened = value =>
    openStages.has(stage(value));


const growthOpen = value =>
    opened(value) ||
    stage(value) === "po received";


const type = row =>
    String(row["Opportunity Type"] || "")
        .trim()
        .toLowerCase();


// ========================================
// NUMBER HELPERS
// ========================================

function number(value) {

    const original = String(value ?? "").trim();

    const cleaned = original.replace(
        /USD|[$,\s()]/g,
        ""
    );

    const parsed = Number(cleaned);

    if (!Number.isFinite(parsed)) {
        return 0;
    }

    return original.startsWith("(")
        ? -parsed
        : parsed;
}


function money(value) {

    return new Intl.NumberFormat(
        "en-US",
        {
            style: "currency",
            currency: "USD",
            maximumFractionDigits: 0
        }
    ).format(value);
}


function count(value) {

    return value.toLocaleString("en-US");
}


function pct(value) {

    return value.toFixed(1) + "%";
}


// ========================================
// DATE HELPERS
// ========================================

function dateInfo(value) {

    const text = String(value || "").trim();

    let match = text.match(
        /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s|$)/
    );

    let year;
    let month;
    let day;

    if (match) {

        month = Number(match[1]);
        day = Number(match[2]);
        year = Number(match[3]);

    } else {

        match = text.match(
            /^(\d{4})-(\d{1,2})-(\d{1,2})(?:T|\s|$)/
        );

        if (!match) {
            return null;
        }

        year = Number(match[1]);
        month = Number(match[2]);
        day = Number(match[3]);
    }

    const date = new Date(0);

    date.setFullYear(
        year,
        month - 1,
        day
    );

    if (
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day
    ) {
        return null;
    }

    return {
        year,
        quarter: "Q" + Math.ceil(month / 3),
        time: date.getTime()
    };
}


// ========================================
// CSV PARSER
// ========================================

function parseCSV(text) {

    const rows = [];

    let row = [];
    let cell = "";
    let quoted = false;

    for (let i = 0; i < text.length; i++) {

        const character = text[i];

        if (character === '"') {

            if (
                quoted &&
                text[i + 1] === '"'
            ) {
                cell += '"';
                i++;
            } else {
                quoted = !quoted;
            }

        } else if (
            character === "," &&
            !quoted
        ) {

            row.push(cell);
            cell = "";

        } else if (
            (
                character === "\n" ||
                character === "\r"
            ) &&
            !quoted
        ) {

            if (
                character === "\r" &&
                text[i + 1] === "\n"
            ) {
                i++;
            }

            row.push(cell);
            cell = "";

            if (
                row.some(value =>
                    value.trim()
                )
            ) {
                rows.push(row);
            }

            row = [];

        } else {

            cell += character;
        }
    }

    if (quoted) {
        throw new Error(
            "Unclosed CSV quote."
        );
    }

    row.push(cell);

    if (
        row.some(value =>
            value.trim()
        )
    ) {
        rows.push(row);
    }

    if (!rows.length) {
        return [];
    }

    const headers = rows.shift().map(
        (value, index) =>
            index
                ? value.trim()
                : value.replace(
                    /^\uFEFF/,
                    ""
                ).trim()
    );

    return rows.map(values =>
        Object.fromEntries(
            headers.map(
                (header, index) => [
                    header,
                    (values[index] || "").trim()
                ]
            )
        )
    );
}


// ========================================
// LOAD CSV FILE
// ========================================

async function loadCSV(path, requiredColumns) {

    const response = await fetch(
        path,
        {
            cache: "no-store"
        }
    );

    if (!response.ok) {

        throw new Error(
            path + ": HTTP " + response.status
        );
    }

    const rows = parseCSV(
        await response.text()
    );

    if (!rows.length) {

        throw new Error(
            path + " is empty."
        );
    }

    const missing = requiredColumns.filter(
        column =>
            !(column in rows[0])
    );

    if (missing.length) {

        throw new Error(
            path +
            " missing: " +
            missing.join(", ")
        );
    }

    return rows;
}


// ========================================
// FILTER HELPERS
// ========================================

function selected(id) {

    return el(id).value;
}


function period(
    date,
    yearId,
    quarterId
) {

    const year = selected(yearId);
    const quarter = selected(quarterId);

    const matchesYear =
        year === "all" ||
        (
            date &&
            String(date.year) === year
        );

    const matchesQuarter =
        quarter === "all" ||
        (
            date &&
            date.quarter === quarter
        );

    return matchesYear && matchesQuarter;
}


// ========================================
// POPULATE YEAR DROPDOWNS
// ========================================

function populateYears(
    id,
    rows,
    field
) {

    const select = el(id);

    const previous = select.value;

    const years = [
        ...new Set(
            rows
                .map(row =>
                    row[field]?.year
                )
                .filter(Boolean)
        )
    ].sort((a, b) => a - b);

    select.replaceChildren(

        new Option(
            "All Years",
            "all"
        ),

        ...years.map(year =>
            new Option(
                String(year),
                String(year)
            )
        )
    );

    const available = [
        ...select.options
    ].some(
        option =>
            option.value === previous
    );

    select.value = available
        ? previous
        : "all";
}


// ========================================
// SELECT MOST RECENT ACTIVITY
// ========================================

function latest(rows) {

    return rows.reduce(
        (previous, current) => {

            if (!previous) {
                return current;
            }

            const currentTime =
                current._activityDate.time;

            const previousTime =
                previous._activityDate.time;

            if (currentTime > previousTime) {
                return current;
            }

            if (currentTime === previousTime) {

                const currentID = String(
                    current["Activity ID"] || ""
                );

                const previousID = String(
                    previous["Activity ID"] || ""
                );

                if (currentID > previousID) {
                    return current;
                }
            }

            return previous;

        },
        null
    );
}


// ========================================
// COMMERCIAL IMPACT ATTRIBUTION
// ========================================

function prepareCommercial(rows) {

    const groups = new Map();

    rows.forEach(row => {

        if (
            ![
                "instrument",
                "consumable"
            ].includes(type(row))
        ) {
            return;
        }

        if (!row["Opportunity ID"]) {
            return;
        }

        if (!row["Created Date"]) {
            return;
        }

        if (
            String(
                row["Subject"] || ""
            ).includes("DNC")
        ) {
            return;
        }

        if (
            /Pre-|pre-/.test(
                row["Subject"] || ""
            )
        ) {
            return;
        }

        if (
            exclusions.has(
                row["Reason"]
            )
        ) {
            return;
        }

        const name = norm(
            row["Assigned"]
        );

        const team =
            dpcr.has(name)
                ? "dpcr"
                : foundation.has(name)
                    ? "foundation"
                    : null;

        const activityDate = dateInfo(
            row["Created Date"]
        );

        if (
            !team ||
            !activityDate
        ) {
            return;
        }

        const activity = {
            ...row,
            _team: team,
            _activityDate: activityDate
        };

        const id = row["Opportunity ID"];

        if (!groups.has(id)) {
            groups.set(id, []);
        }

        groups.get(id).push(activity);
    });


    const result = [];

    groups.forEach(activities => {

        const dpcrActivities =
            activities.filter(
                activity =>
                    activity._team === "dpcr"
            );

        const foundationActivities =
            activities.filter(
                activity =>
                    activity._team === "foundation"
            );

        const recent = latest(activities);

        let chosen = null;

        // Consumable opportunities:
        // Credit dPCR when supported.

        if (
            type(recent) === "consumable"
        ) {

            chosen = latest(
                dpcrActivities
            );

        } else {

            const instrument = String(
                recent["Instrument Type"] || ""
            ).trim();

            if (instrument) {

                const isQIAcuity =
                    qiacuity.has(
                        instrument.toLowerCase()
                    );

                if (isQIAcuity) {

                    chosen = latest(
                        dpcrActivities
                    );

                } else {

                    chosen =
                        foundationActivities.length
                            ? null
                            : latest(dpcrActivities);
                }

            } else {

                chosen =
                    recent._team === "dpcr"
                        ? recent
                        : null;
            }
        }

        if (!chosen) {
            return;
        }

        const opportunityStage =
            chosen["Opportunity Stage"];

        const commercialDate =
            closed(opportunityStage)
                ? (
                    dateInfo(
                        chosen[
                            "Opportunity Won/Lost Date"
                        ]
                    ) ||
                    dateInfo(
                        chosen["Close Date"]
                    )
                )
                : dateInfo(
                    chosen["Close Date"]
                );

        result.push({
            ...chosen,
            _date: commercialDate
        });
    });

    return result;
}


// ========================================
// GROWTH CREATION ATTRIBUTION
// ========================================

function prepareGrowth(rows) {

    const byId = new Map();

    rows.forEach(row => {

        const id = row["Opportunity ID"];

        if (!id) {
            return;
        }

        if (
            !dpcr.has(
                norm(row["Created By"])
            )
        ) {
            return;
        }

        if (
            ![
                "instrument",
                "consumable",
                "genomic service"
            ].includes(type(row))
        ) {
            return;
        }

        byId.set(id, {

            ...row,

            _created: dateInfo(
                row["Created Date"]
            ),

            _openDate: dateInfo(
                row["Close Date"]
            ),

            _closedDate:
                dateInfo(
                    row["Opportunity Won/Lost Date"]
                ) ||
                dateInfo(
                    row["Close Date"]
                )
        });
    });

    return [
        ...byId.values()
    ];
}


// ========================================
// KPI CARD DEFINITIONS
// ========================================

// Each entry contains:
// 1. Container ID
// 2. KPI value ID
// 3. KPI title
// 4. Calculation definition
// 5. Applicable filters

const cards = [

    [
        "commercial-closed-cards",
        "closed-opportunity-count",
        "Closed Opportunities",
        "Unique dPCR-attributed opportunities with Won or Lost stage.",
        "Won/Lost Year and Quarter; Opportunity Type."
    ],

    [
        "commercial-closed-cards",
        "enabled-revenue",
        "Enabled Revenue",
        "Sum of Amount (converted) for won, dPCR-attributed opportunities.",
        "Won/Lost Year and Quarter; Opportunity Type."
    ],

    [
        "commercial-closed-cards",
        "win-rate",
        "WIN%",
        "Won opportunities ÷ (Won + Lost opportunities) × 100.",
        "Won/Lost Year and Quarter; Opportunity Type."
    ],

    [
        "commercial-open-cards",
        "open-opportunity-count",
        "Open Opportunities",
        "Unique dPCR-attributed opportunities in an open sales stage.",
        "Expected Close Year and Quarter; Opportunity Type."
    ],

    [
        "commercial-open-cards",
        "open-pipeline",
        "Open Pipeline",
        "Sum of Amount (converted) for open opportunities.",
        "Expected Close Year and Quarter; Opportunity Type."
    ],

    [
        "commercial-open-cards",
        "weighted-revenue",
        "Weighted Revenue",
        "Sum of Expected Revenue (converted) for open opportunities.",
        "Expected Close Year and Quarter; Opportunity Type."
    ],

    [
        "growth-cards",
        "growth-opportunities-created",
        "Opportunities Created",
        "Unique opportunities created by the six dPCR FAS members.",
        "Created Year and Quarter; Opportunity Type."
    ],

    [
        "growth-cards",
        "growth-open-pipeline",
        "Open Pipeline",
        "Sum of Amount (converted) for open FAS-created opportunities, including PO received.",
        "Expected Close Year and Quarter; Opportunity Type."
    ],

    [
        "growth-cards",
        "growth-revenue-won",
        "Revenue Won",
        "Sum of Amount (converted) for won FAS-created opportunities.",
        "Won/Lost Year and Quarter; Opportunity Type."
    ],

    [
        "growth-cards",
        "growth-conversion-rate",
        "Lead Pass Conversion Rate",
        "Won opportunities from the selected created cohort ÷ all opportunities created in that cohort × 100. Open opportunities remain in the denominator.",
        "Created Year and Quarter; Opportunity Type."
    ],

    [
        "growth-cards",
        "growth-win-rate",
        "Opportunity Win Rate",
        "Won opportunities ÷ (Won + Lost opportunities) × 100. Open opportunities are excluded.",
        "Won/Lost Year and Quarter; Opportunity Type."
    ]
];


// ========================================
// GENERATE KPI CARDS AND TOOLTIPS
// ========================================

function buildCards() {

    cards.forEach(
        ([
            container,
            id,
            title,
            definition,
            filters
        ]) => {

            const card =
                document.createElement("article");

            card.className =
                "kpi-card" +
                (
                    id.includes("rate")
                        ? " green"
                        : ""
                );

            const label =
                document.createElement("div");

            label.className = "kpi-label";

            const text =
                document.createElement("span");

            text.textContent = title;

            const wrap =
                document.createElement("span");

            wrap.className = "info-wrap";

            const button =
                document.createElement("button");

            button.type = "button";
            button.className = "info-button";
            button.textContent = "i";

            button.setAttribute(
                "aria-label",
                "Definition of " + title
            );

            button.setAttribute(
                "aria-expanded",
                "false"
            );

            const tooltip =
                document.createElement("span");

            tooltip.className = "info-tooltip";

            tooltip.id = "tip-" + id;

            tooltip.textContent =
                definition +
                " Filters: " +
                filters;

            button.setAttribute(
                "aria-describedby",
                tooltip.id
            );

            // Open or close tooltip on click.

            button.addEventListener(
                "click",
                () => {

                    const shouldOpen =
                        !wrap.classList.contains(
                            "open"
                        );

                    document.querySelectorAll(
                        ".info-wrap.open"
                    ).forEach(item => {

                        item.classList.remove(
                            "open"
                        );

                        item.querySelector(
                            "button"
                        ).setAttribute(
                            "aria-expanded",
                            "false"
                        );
                    });

                    wrap.classList.toggle(
                        "open",
                        shouldOpen
                    );

                    button.setAttribute(
                        "aria-expanded",
                        String(shouldOpen)
                    );
                }
            );

            wrap.append(
                button,
                tooltip
            );

            label.append(
                text,
                wrap
            );

            const value =
                document.createElement("div");

            value.className = "kpi-value";
            value.id = id;
            value.textContent = "…";

            card.append(
                label,
                value
            );

            el(container).append(card);
        }
    );
}


// ========================================
// CLOSE TOOLTIPS WHEN CLICKING OUTSIDE
// ========================================

document.addEventListener(
    "click",
    event => {

        if (
            event.target.closest(
                ".info-wrap"
            )
        ) {
            return;
        }

        document.querySelectorAll(
            ".info-wrap.open"
        ).forEach(item => {

            item.classList.remove("open");

            item.querySelector(
                "button"
            ).setAttribute(
                "aria-expanded",
                "false"
            );
        });
    }
);


// ========================================
// UPDATE KPI TEXT
// ========================================

function set(id, value) {

    el(id).textContent = value;
}


// ========================================
// COMMERCIAL IMPACT CALCULATIONS
// ========================================

function refreshCommercial() {

    const byType = row =>

        selected(
            "opportunity-type-filter"
        ) === "all" ||

        type(row) === selected(
            "opportunity-type-filter"
        );


    // Closed opportunities

    const closedRows = commercial.filter(
        row =>

            closed(
                row["Opportunity Stage"]
            ) &&

            byType(row) &&

            period(
                row._date,
                "closed-year-filter",
                "closed-quarter-filter"
            )
    );


    // Open opportunities

    const openRows = commercial.filter(
        row =>

            opened(
                row["Opportunity Stage"]
            ) &&

            byType(row) &&

            period(
                row._date,
                "open-year-filter",
                "open-quarter-filter"
            )
    );


    const wins = closedRows.filter(
        row =>
            won(
                row["Opportunity Stage"]
            )
    );

    const losses = closedRows.filter(
        row =>
            lost(
                row["Opportunity Stage"]
            )
    );


    // Closed Opportunity Count

    set(
        "closed-opportunity-count",
        count(closedRows.length)
    );


    // Enabled Revenue

    const enabledRevenue = wins.reduce(
        (total, row) =>

            total + number(
                row["Amount (converted)"]
            ),

        0
    );

    set(
        "enabled-revenue",
        money(enabledRevenue)
    );


    // WIN%

    const winRate =
        wins.length + losses.length > 0
            ? (
                wins.length /
                (
                    wins.length +
                    losses.length
                )
            ) * 100
            : 0;

    set(
        "win-rate",
        pct(winRate)
    );


    // Open Opportunity Count

    set(
        "open-opportunity-count",
        count(openRows.length)
    );


    // Open Pipeline

    const openPipeline = openRows.reduce(
        (total, row) =>

            total + number(
                row["Amount (converted)"]
            ),

        0
    );

    set(
        "open-pipeline",
        money(openPipeline)
    );


    // Weighted Revenue

    const weightedRevenue = openRows.reduce(
        (total, row) =>

            total + number(
                row["Expected Revenue (converted)"]
            ),

        0
    );

    set(
        "weighted-revenue",
        money(weightedRevenue)
    );
}


// ========================================
// GROWTH CREATION CALCULATIONS
// ========================================

function refreshGrowth() {

    // Shared Opportunity Type filter

    const byType = row =>

        selected(
            "growth-type-filter"
        ) === "all" ||

        type(row) === selected(
            "growth-type-filter"
        );


    // ====================================
    // CREATED COHORT
    // ====================================

    // Used for:
    // Opportunities Created
    // Lead Pass Conversion Rate

    const cohort = growth.filter(
        row =>

            byType(row) &&

            period(
                row._created,
                "growth-created-year-filter",
                "growth-created-quarter-filter"
            )
    );


    // ====================================
    // OPEN OPPORTUNITIES
    // ====================================

    // Used for:
    // Open Pipeline

    const openRows = growth.filter(
        row =>

            byType(row) &&

            growthOpen(row.Stage) &&

            period(
                row._openDate,
                "growth-open-year-filter",
                "growth-open-quarter-filter"
            )
    );


    // ====================================
    // CLOSED OPPORTUNITIES
    // ====================================

    // Used for:
    // Revenue Won
    // Opportunity Win Rate

    const closedRows = growth.filter(
        row =>

            byType(row) &&

            closed(row.Stage) &&

            period(
                row._closedDate,
                "growth-closed-year-filter",
                "growth-closed-quarter-filter"
            )
    );


    // ====================================
    // WON OPPORTUNITIES BY COHORT
    // ====================================

    const wonCohort = cohort.filter(
        row =>
            won(row.Stage)
    );


    // ====================================
    // WON OPPORTUNITIES BY CLOSED DATE
    // ====================================

    const wonClosed = closedRows.filter(
        row =>
            won(row.Stage)
    );


    // ====================================
    // KPI 1: OPPORTUNITIES CREATED
    // ====================================

    set(
        "growth-opportunities-created",
        count(cohort.length)
    );


    // ====================================
    // KPI 2: OPEN PIPELINE
    // ====================================

    const openPipeline = openRows.reduce(
        (total, row) =>

            total + number(
                row["Amount (converted)"]
            ),

        0
    );

    set(
        "growth-open-pipeline",
        money(openPipeline)
    );


    // ====================================
    // KPI 3: REVENUE WON
    // ====================================

    const revenueWon = wonClosed.reduce(
        (total, row) =>

            total + number(
                row["Amount (converted)"]
            ),

        0
    );

    set(
        "growth-revenue-won",
        money(revenueWon)
    );


    // ====================================
    // KPI 4: LEAD PASS CONVERSION RATE
    // ====================================

    // Formula:
    //
    // Won Opportunities Created in Period
    // -----------------------------------
    // Total Opportunities Created in Period
    //
    // × 100
    //
    // Includes currently open opportunities
    // in the denominator.

    const leadPassConversionRate =
        cohort.length > 0

            ? (
                wonCohort.length /
                cohort.length
            ) * 100

            : 0;

    set(
        "growth-conversion-rate",
        pct(leadPassConversionRate)
    );


    // ====================================
    // KPI 5: OPPORTUNITY WIN RATE
    // ====================================

    // Formula:
    //
    // Won Opportunities
    // -----------------------
    // Won + Lost Opportunities
    //
    // × 100
    //
    // Uses Won/Lost Year and Quarter.
    // Excludes open opportunities.

    const opportunityWinRate =
        closedRows.length > 0

            ? (
                wonClosed.length /
                closedRows.length
            ) * 100

            : 0;

    set(
        "growth-win-rate",
        pct(opportunityWinRate)
    );
}


// ========================================
// INITIALIZE DASHBOARD
// ========================================

async function initializeDashboard() {

    // Generate KPI cards and tooltips.

    buildCards();


    // ====================================
    // COMMERCIAL IMPACT FILTER LISTENERS
    // ====================================

    [
        "opportunity-type-filter",
        "closed-year-filter",
        "closed-quarter-filter",
        "open-year-filter",
        "open-quarter-filter"
    ].forEach(id => {

        el(id).addEventListener(
            "change",
            refreshCommercial
        );
    });


    // ====================================
    // GROWTH CREATION FILTER LISTENERS
    // ====================================

    [
        "growth-type-filter",
        "growth-created-year-filter",
        "growth-created-quarter-filter",
        "growth-open-year-filter",
        "growth-open-quarter-filter",
        "growth-closed-year-filter",
        "growth-closed-quarter-filter"
    ].forEach(id => {

        el(id).addEventListener(
            "change",
            refreshGrowth
        );
    });


    // ====================================
    // LOAD COMMERCIAL IMPACT CSV
    // ====================================

    const commercialTask = loadCSV(

        "./data/opportunities.csv",

        [
            "Opportunity ID",
            "Activity ID",
            "Assigned",
            "Subject",
            "Created Date",
            "Instrument Type",
            "Opportunity Type",
            "Opportunity Stage",
            "Opportunity Won/Lost Date",
            "Close Date",
            "Reason",
            "Amount (converted)",
            "Expected Revenue (converted)"
        ]

    ).then(rows => {

        commercial = prepareCommercial(rows);

        populateYears(
            "closed-year-filter",

            commercial.filter(
                row =>
                    closed(
                        row["Opportunity Stage"]
                    )
            ),

            "_date"
        );

        populateYears(
            "open-year-filter",

            commercial.filter(
                row =>
                    opened(
                        row["Opportunity Stage"]
                    )
            ),

            "_date"
        );

        refreshCommercial();
    });


    // ====================================
    // LOAD GROWTH CREATION CSV
    // ====================================

    const growthTask = loadCSV(

        "./data/growth_creation.csv",

        [
            "Created By",
            "Opportunity ID",
            "Opportunity Type",
            "Stage",
            "Created Date",
            "Close Date",
            "Opportunity Won/Lost Date",
            "Amount (converted)"
        ]

    ).then(rows => {

        growth = prepareGrowth(rows);


        // Created Year dropdown

        populateYears(
            "growth-created-year-filter",
            growth,
            "_created"
        );


        // Expected Close Year dropdown

        populateYears(
            "growth-open-year-filter",

            growth.filter(
                row =>
                    growthOpen(row.Stage)
            ),

            "_openDate"
        );


        // Won/Lost Year dropdown

        populateYears(
            "growth-closed-year-filter",

            growth.filter(
                row =>
                    closed(row.Stage)
            ),

            "_closedDate"
        );


        refreshGrowth();
    });


    // ====================================
    // HANDLE DATA LOADING RESULTS
    // ====================================

    const results = await Promise.allSettled(
        [
            commercialTask,
            growthTask
        ]
    );

    const failures = results.filter(
        result =>
            result.status === "rejected"
    );

    if (failures.length) {

        el("dashboard-status").textContent =
            failures
                .map(
                    result =>
                        result.reason.message
                )
                .join(" | ");

    } else {

        console.log(
            "Loaded Commercial Impact and Growth Creation datasets."
        );
    }
}


// ========================================
// PASSWORD HASH
// ========================================

async function hash(text) {

    const data = new TextEncoder().encode(
        text
    );

    const buffer = await crypto.subtle.digest(
        "SHA-256",
        data
    );

    return [
        ...new Uint8Array(buffer)
    ]
        .map(
            byte =>
                byte.toString(16).padStart(2, "0")
        )
        .join("");
}


// ========================================
// LOGIN
// ========================================

el("login-form").addEventListener(
    "submit",

    async event => {

        event.preventDefault();

        const input = el(
            "dashboard-password"
        );

        const error = el(
            "login-error"
        );

        try {

            const enteredHash = await hash(
                input.value
            );

            const valid =
                enteredHash === PASSWORD_HASH;

            input.value = "";

            if (!valid) {

                error.textContent =
                    "Incorrect password.";

                error.hidden = false;

                input.focus();

                return;
            }

            error.hidden = true;

            el("login-screen").hidden = true;

            el("dashboard-content").hidden = false;

            await initializeDashboard();

        } catch (errorObject) {

            error.textContent =
                "Unable to sign in: " +
                errorObject.message;

            error.hidden = false;
        }
    }
);
