// ========================================
// dPCR FAS PERFORMANCE & IMPACT DASHBOARD
// ========================================

let allOpportunities = [];
let allGrowthOpportunities = [];
let dashboardInitialized = false;


// ========================================
// TEMPORARY PASSWORD LOGIN
// ========================================

// IMPORTANT:
// This is a client-side password gate.
// It does NOT securely protect CSV files
// hosted on public GitHub Pages.

const DASHBOARD_PASSWORD_HASH =
    "7559cf768e8ae8ec47c9260a786c244ea1455177e4a359d755b946ef0a4a26a6";


async function sha256(text) {
    const data = new TextEncoder().encode(text);

    const hashBuffer = await crypto.subtle.digest(
        "SHA-256",
        data
    );

    return [...new Uint8Array(hashBuffer)]
        .map(byte =>
            byte.toString(16).padStart(2, "0")
        )
        .join("");
}


async function handleLogin(event) {
    event.preventDefault();

    const passwordInput =
        document.getElementById("dashboard-password");

    const loginError =
        document.getElementById("login-error");

    const loginScreen =
        document.getElementById("login-screen");

    const dashboardContent =
        document.getElementById("dashboard-content");

    if (
        !passwordInput ||
        !loginScreen ||
        !dashboardContent
    ) {
        console.error(
            "Login elements are missing from index.html."
        );
        return;
    }

    try {
        const enteredHash = await sha256(
            passwordInput.value
        );

        passwordInput.value = "";

        if (enteredHash === DASHBOARD_PASSWORD_HASH) {
            if (loginError) {
                loginError.hidden = true;
            }

            loginScreen.hidden = true;
            dashboardContent.hidden = false;

            if (!dashboardInitialized) {
                dashboardInitialized = true;
                initializeDashboard();
            }
        } else {
            if (loginError) {
                loginError.textContent =
                    "Incorrect password.";
                loginError.hidden = false;
            }

            passwordInput.focus();
        }

    } catch (error) {
        console.error("Login error:", error);

        if (loginError) {
            loginError.textContent =
                "Unable to verify password.";
            loginError.hidden = false;
        }
    }
}


function initializeLogin() {
    const loginForm =
        document.getElementById("login-form");

    if (!loginForm) {
        console.error(
            "Login form is missing from index.html."
        );
        return;
    }

    loginForm.addEventListener(
        "submit",
        handleLogin
    );
}


// ========================================
// FAS TEAM DEFINITIONS
// ========================================

const dpcrFASTeam = [
    "Yotam Blech-Hermoni",
    "Zacharia Belgacem",
    "Daniel Yu",
    "Julia Adams",
    "Michael Busche",
    "Nicole Rubin Romero"
];

const foundationFASTeam = [
    "Anna Babushkina",
    "Ashley Adler",
    "Drew Allen",
    "Frank Fischinger",
    "Joanna Plunkitt",
    "Megan Gallagher",
    "Sim Winitz",
    "Yan Ouyang",
    "Amanda Gonzalez",
    "Saliha Majdoul"
];


// ========================================
// NAME NORMALIZATION
// ========================================

function normalizeFASName(name) {
    return String(name || "")
        .trim()
        .toLowerCase()
        .replace(/[-–—]/g, " ")
        .replace(/\s+/g, " ");
}


const dpcrFASNames = new Set(
    dpcrFASTeam.map(normalizeFASName)
);

const foundationFASNames = new Set(
    foundationFASTeam.map(normalizeFASName)
);


function isDpcrFAS(name) {
    return dpcrFASNames.has(
        normalizeFASName(name)
    );
}


function isFoundationFAS(name) {
    return foundationFASNames.has(
        normalizeFASName(name)
    );
}


// ========================================
// QIACUITY INSTRUMENTS
// ========================================

const qiacuityInstruments = new Set([
    "qiacuity one, 2-plex",
    "qiacuity one, 5-plex",
    "qiacuity four",
    "qiacuity eight",
    "qiacuitydx"
]);


function isQIAcuity(instrumentType) {
    return qiacuityInstruments.has(
        String(instrumentType || "")
            .trim()
            .toLowerCase()
    );
}


// ========================================
// OPPORTUNITY TYPES
// ========================================

function getOpportunityType(row) {
    return String(
        row["Opportunity Type"] || ""
    ).trim().toLowerCase();
}


// Commercial Impact:
// Instrument and Consumable only.

function isValidCommercialType(row) {
    const type = getOpportunityType(row);

    return (
        type === "instrument" ||
        type === "consumable"
    );
}


// Growth Creation:
// Instrument, Consumable, Genomic Service.

const growthOpportunityTypes = new Set([
    "instrument",
    "consumable",
    "genomic service"
]);


function isValidGrowthType(row) {
    return growthOpportunityTypes.has(
        getOpportunityType(row)
    );
}


// ========================================
// COMMERCIAL IMPACT EXCLUSIONS
// ========================================

// Case-sensitive uppercase DNC only.

function isDNC(subject) {
    return String(subject || "").includes("DNC");
}


// Exclude Pre- and pre-.

function isPreSalesActivity(subject) {
    const value = String(subject || "");

    return (
        value.includes("Pre-") ||
        value.includes("pre-")
    );
}


// These Reason exclusions apply ONLY
// to Commercial Impact.

const excludedReasons = new Set([
    "Business Closure",
    "Business Closure or Contact Lost",
    "Lost or No Funding",
    "Rejected - no funding"
]);


function isExcludedReason(reason) {
    return excludedReasons.has(
        String(reason || "").trim()
    );
}


// ========================================
// OPPORTUNITY STAGES
// ========================================

function normalizeStage(stage) {
    return String(stage || "")
        .trim()
        .toLowerCase();
}


function isWon(stage) {
    const value = normalizeStage(stage);

    return (
        value === "order" ||
        value === "order partially won"
    );
}


function isLost(stage) {
    return normalizeStage(stage) === "lost";
}


function isClosed(stage) {
    return isWon(stage) || isLost(stage);
}


const openStages = new Set([
    "universe",
    "above the funnel",
    "enter the funnel",
    "mid funnel",
    "best few - upside",
    "best few - forecastable"
]);


function isOpen(stage) {
    return openStages.has(
        normalizeStage(stage)
    );
}


// Growth Creation additionally treats
// PO received as Open.

const growthOpenStages = new Set([
    ...openStages,
    "po received"
]);


function isGrowthOpen(stage) {
    return growthOpenStages.has(
        normalizeStage(stage)
    );
}


// ========================================
// DATE HELPERS
// ========================================

function getDateInfo(dateValue) {
    if (!dateValue) {
        return null;
    }

    const value = String(dateValue).trim();

    let year;
    let month;
    let day;

    const usMatch = value.match(
        /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s|$)/
    );

    const isoMatch = value.match(
        /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]|$)/
    );

    if (usMatch) {
        month = Number(usMatch[1]);
        day = Number(usMatch[2]);
        year = Number(usMatch[3]);

    } else if (isoMatch) {
        year = Number(isoMatch[1]);
        month = Number(isoMatch[2]);
        day = Number(isoMatch[3]);

    } else {
        return null;
    }

    const date = new Date(0);

    date.setFullYear(
        year,
        month - 1,
        day
    );

    date.setHours(0, 0, 0, 0);

    if (
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day
    ) {
        return null;
    }

    return {
        year,
        month,
        day,
        quarter: "Q" + Math.ceil(month / 3),
        timestamp: date.getTime()
    };
}


// ========================================
// COMMERCIAL REPORTING DATE
// ========================================

// Closed:
// Opportunity Won/Lost Date
// Fallback: Close Date
//
// Open:
// Close Date

function getCommercialDateInfo(row) {
    const stage = row["Opportunity Stage"];

    if (isClosed(stage)) {
        return (
            getDateInfo(
                row["Opportunity Won/Lost Date"]
            ) ||
            getDateInfo(
                row["Close Date"]
            )
        );
    }

    if (isOpen(stage)) {
        return getDateInfo(
            row["Close Date"]
        );
    }

    return null;
}


// ========================================
// NUMBER HELPERS
// ========================================

function parseNumber(value) {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return 0;
    }

    const originalValue = String(value).trim();

    const isNegative =
        originalValue.startsWith("(") &&
        originalValue.endsWith(")");

    const cleanedValue = originalValue.replace(
        /USD|[$,\s()]/g,
        ""
    );

    const number = Number(cleanedValue);

    if (!Number.isFinite(number)) {
        return 0;
    }

    return isNegative ? -number : number;
}


const currencyFormatter = new Intl.NumberFormat(
    "en-US",
    {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0
    }
);


function formatCurrency(value) {
    return currencyFormatter.format(value);
}


// ========================================
// CSV PARSER
// ========================================

function parseCSVRows(csvText) {
    const rows = [];

    let row = [];
    let value = "";
    let insideQuotes = false;

    for (let i = 0; i < csvText.length; i++) {
        const character = csvText[i];
        const nextCharacter = csvText[i + 1];

        if (character === '"') {
            if (
                insideQuotes &&
                nextCharacter === '"'
            ) {
                value += '"';
                i++;
            } else {
                insideQuotes = !insideQuotes;
            }

        } else if (
            character === "," &&
            !insideQuotes
        ) {
            row.push(value);
            value = "";

        } else if (
            (character === "\n" || character === "\r") &&
            !insideQuotes
        ) {
            if (
                character === "\r" &&
                nextCharacter === "\n"
            ) {
                i++;
            }

            row.push(value);
            value = "";

            if (
                row.some(cell =>
                    String(cell).trim() !== ""
                )
            ) {
                rows.push(row);
            }

            row = [];

        } else {
            value += character;
        }
    }

    if (insideQuotes) {
        throw new Error(
            "CSV contains an unclosed quoted field."
        );
    }

    row.push(value);

    if (
        row.some(cell =>
            String(cell).trim() !== ""
        )
    ) {
        rows.push(row);
    }

    return rows;
}


function parseCSV(csvText) {
    const rows = parseCSVRows(csvText);

    if (rows.length === 0) {
        return [];
    }

    const headers = rows[0].map(
        (header, index) => {
            let cleanedHeader = String(header).trim();

            if (index === 0) {
                cleanedHeader = cleanedHeader.replace(
                    /^\uFEFF/,
                    ""
                );
            }

            return cleanedHeader;
        }
    );

    return rows.slice(1).map(values => {
        const opportunity = {};

        headers.forEach((header, index) => {
            opportunity[header] =
                values[index] !== undefined
                    ? String(values[index]).trim()
                    : "";
        });

        return opportunity;
    });
}


// ========================================
// GENERAL DISPLAY HELPERS
// ========================================

function setText(id, text) {
    const element = document.getElementById(id);

    if (!element) {
        throw new Error(
            "Missing element in index.html: " + id
        );
    }

    element.textContent = text;
}


function getSelectValue(id) {
    const element = document.getElementById(id);

    return element ? element.value : "all";
}


function matchesPeriod(
    dateInfo,
    selectedYear,
    selectedQuarter
) {
    const matchesYear =
        selectedYear === "all" ||
        (
            dateInfo !== null &&
            dateInfo !== undefined &&
            String(dateInfo.year) === selectedYear
        );

    const matchesQuarter =
        selectedQuarter === "all" ||
        (
            dateInfo !== null &&
            dateInfo !== undefined &&
            dateInfo.quarter === selectedQuarter
        );

    return matchesYear && matchesQuarter;
}


function populateYearFilter(
    filterId,
    opportunities,
    dateField
) {
    const filter = document.getElementById(filterId);

    if (!filter) {
        return;
    }

    const previousSelection = filter.value;

    const years = [
        ...new Set(
            opportunities
                .map(row => row[dateField])
                .filter(date =>
                    date !== null &&
                    date !== undefined
                )
                .map(date => date.year)
        )
    ].sort((a, b) => a - b);

    filter.innerHTML = "";

    const allOption = document.createElement("option");

    allOption.value = "all";
    allOption.textContent = "All Years";

    filter.appendChild(allOption);

    years.forEach(year => {
        const option = document.createElement("option");

        option.value = String(year);
        option.textContent = String(year);

        filter.appendChild(option);
    });

    const availableValues = [
        ...filter.options
    ].map(option => option.value);

    filter.value =
        availableValues.includes(previousSelection)
            ? previousSelection
            : "all";
}


function addChangeListener(id, handler) {
    const element = document.getElementById(id);

    if (element) {
        element.addEventListener(
            "change",
            handler
        );
    }
}


// ========================================
// COMMERCIAL IMPACT: PREPARE ACTIVITIES
// ========================================

function prepareActivities(rows) {
    return rows
        .filter(row => {

            if (!isValidCommercialType(row)) {
                return false;
            }

            if (isDNC(row["Subject"])) {
                return false;
            }

            if (isPreSalesActivity(row["Subject"])) {
                return false;
            }

            if (isExcludedReason(row["Reason"])) {
                return false;
            }

            const assigned = row["Assigned"];

            if (
                !isDpcrFAS(assigned) &&
                !isFoundationFAS(assigned)
            ) {
                return false;
            }

            if (
                !String(
                    row["Opportunity ID"] || ""
                ).trim()
            ) {
                return false;
            }

            return getDateInfo(
                row["Created Date"]
            ) !== null;
        })

        .map(row => ({
            ...row,

            _demoDateInfo: getDateInfo(
                row["Created Date"]
            ),

            _team: isDpcrFAS(
                row["Assigned"]
            )
                ? "dpcr"
                : "foundation"
        }));
}


// ========================================
// GROUP ACTIVITIES BY OPPORTUNITY
// ========================================

function groupByOpportunity(activities) {
    const groups = new Map();

    activities.forEach(activity => {
        const id = String(
            activity["Opportunity ID"]
        ).trim();

        if (!groups.has(id)) {
            groups.set(id, []);
        }

        groups.get(id).push(activity);
    });

    return groups;
}


// ========================================
// SELECT MOST RECENT ACTIVITY
// ========================================

function selectMostRecent(activities) {
    if (activities.length === 0) {
        return null;
    }

    return activities.reduce(
        (latest, current) => {

            if (!latest) {
                return current;
            }

            const currentDate =
                current._demoDateInfo.timestamp;

            const latestDate =
                latest._demoDateInfo.timestamp;

            if (currentDate > latestDate) {
                return current;
            }

            if (currentDate === latestDate) {
                const currentID = String(
                    current["Activity ID"] || ""
                );

                const latestID = String(
                    latest["Activity ID"] || ""
                );

                if (currentID > latestID) {
                    return current;
                }
            }

            return latest;
        },
        null
    );
}


// ========================================
// COMMERCIAL IMPACT ATTRIBUTION
// ========================================

function selectActivityForTeam(
    activities,
    targetTeam
) {
    const dpcrActivities = activities.filter(
        activity => activity._team === "dpcr"
    );

    const foundationActivities = activities.filter(
        activity => activity._team === "foundation"
    );

    const latestActivity = selectMostRecent(activities);

    if (!latestActivity) {
        return null;
    }

    const opportunityType =
        getOpportunityType(latestActivity);

    // Consumables:
    // Each supporting team receives credit once.

    if (opportunityType === "consumable") {
        if (targetTeam === "dpcr") {
            return selectMostRecent(dpcrActivities);
        }

        if (targetTeam === "foundation") {
            return selectMostRecent(foundationActivities);
        }

        return null;
    }

    // Instrument opportunities.

    const instrumentType =
        latestActivity["Instrument Type"];

    const hasInstrumentType =
        String(instrumentType || "").trim() !== "";

    if (hasInstrumentType) {
        const priorityTeam =
            isQIAcuity(instrumentType)
                ? "dpcr"
                : "foundation";

        const priorityActivities =
            priorityTeam === "dpcr"
                ? dpcrActivities
                : foundationActivities;

        if (priorityActivities.length > 0) {
            return targetTeam === priorityTeam
                ? selectMostRecent(priorityActivities)
                : null;
        }

        // Fallback to whichever team supported it.

        const fallbackTeam =
            priorityTeam === "dpcr"
                ? "foundation"
                : "dpcr";

        if (targetTeam !== fallbackTeam) {
            return null;
        }

        return selectMostRecent(
            fallbackTeam === "dpcr"
                ? dpcrActivities
                : foundationActivities
        );
    }

    // Missing Instrument Type:
    // Use most recent supporting team.

    return latestActivity._team === targetTeam
        ? latestActivity
        : null;
}


// ========================================
// DEDUPLICATE COMMERCIAL OPPORTUNITIES
// ========================================

function deduplicateOpportunities(
    activities,
    targetTeam
) {
    const groups = groupByOpportunity(activities);
    const selectedOpportunities = [];

    groups.forEach(opportunityActivities => {
        const selected = selectActivityForTeam(
            opportunityActivities,
            targetTeam
        );

        if (selected) {
            selectedOpportunities.push({
                ...selected,

                _commercialDateInfo:
                    getCommercialDateInfo(selected)
            });
        }
    });

    return selectedOpportunities;
}


// ========================================
// COMMERCIAL IMPACT FILTERS
// ========================================

function matchesCommercialType(row) {
    const selectedType = getSelectValue(
        "opportunity-type-filter"
    );

    return (
        selectedType === "all" ||
        getOpportunityType(row) === selectedType
    );
}


function getFilteredClosedOpportunities() {
    const year = getSelectValue(
        "closed-year-filter"
    );

    const quarter = getSelectValue(
        "closed-quarter-filter"
    );

    return allOpportunities.filter(row =>
        isClosed(row["Opportunity Stage"]) &&
        matchesCommercialType(row) &&
        matchesPeriod(
            row._commercialDateInfo,
            year,
            quarter
        )
    );
}


function getFilteredOpenOpportunities() {
    const year = getSelectValue(
        "open-year-filter"
    );

    const quarter = getSelectValue(
        "open-quarter-filter"
    );

    return allOpportunities.filter(row =>
        isOpen(row["Opportunity Stage"]) &&
        matchesCommercialType(row) &&
        matchesPeriod(
            row._commercialDateInfo,
            year,
            quarter
        )
    );
}


// ========================================
// COMMERCIAL IMPACT KPI CALCULATIONS
// ========================================

function calculateClosedKPIs(opportunities) {
    let enabledRevenue = 0;
    let wins = 0;
    let losses = 0;

    opportunities.forEach(row => {
        const stage = row["Opportunity Stage"];

        if (isWon(stage)) {
            enabledRevenue += parseNumber(
                row["Amount (converted)"]
            );

            wins++;

        } else if (isLost(stage)) {
            losses++;
        }
    });

    const totalClosed = wins + losses;

    return {
        enabledRevenue,
        wins,
        losses,

        winRate: totalClosed > 0
            ? (wins / totalClosed) * 100
            : 0
    };
}


function calculateOpenKPIs(opportunities) {
    let openPipeline = 0;
    let weightedRevenue = 0;

    opportunities.forEach(row => {
        openPipeline += parseNumber(
            row["Amount (converted)"]
        );

        weightedRevenue += parseNumber(
            row["Expected Revenue (converted)"]
        );
    });

    return {
        openPipeline,
        weightedRevenue
    };
}


// ========================================
// REFRESH COMMERCIAL IMPACT
// ========================================

function refreshClosedSection() {
    const opportunities =
        getFilteredClosedOpportunities();

    const results =
        calculateClosedKPIs(opportunities);

    setText(
        "closed-opportunity-count",
        opportunities.length.toLocaleString("en-US")
    );

    setText(
        "enabled-revenue",
        formatCurrency(results.enabledRevenue)
    );

    setText(
        "win-rate",
        results.winRate.toFixed(1) + "%"
    );

    console.log("--- CLOSED OPPORTUNITIES ---");
    console.log("Closed opportunities:", opportunities.length);
    console.log("Enabled Revenue:", results.enabledRevenue);
    console.log("Wins:", results.wins);
    console.log("Losses:", results.losses);
    console.log("WIN%:", results.winRate);
}


function refreshOpenSection() {
    const opportunities =
        getFilteredOpenOpportunities();

    const results =
        calculateOpenKPIs(opportunities);

    setText(
        "open-opportunity-count",
        opportunities.length.toLocaleString("en-US")
    );

    setText(
        "open-pipeline",
        formatCurrency(results.openPipeline)
    );

    setText(
        "weighted-revenue",
        formatCurrency(results.weightedRevenue)
    );

    console.log("--- OPEN OPPORTUNITIES ---");
    console.log("Open opportunities:", opportunities.length);
    console.log("Open Pipeline:", results.openPipeline);
    console.log("Weighted Revenue:", results.weightedRevenue);
}


function refreshCommercialDashboard() {
    refreshClosedSection();
    refreshOpenSection();
}


// ========================================
// LOAD COMMERCIAL IMPACT DATA
// ========================================

async function loadOpportunityData() {
    try {
        const response = await fetch(
            "./data/opportunities.csv",
            { cache: "no-store" }
        );

        if (!response.ok) {
            throw new Error(
                "Could not load opportunities.csv. HTTP " +
                response.status
            );
        }

        const rows = parseCSV(
            await response.text()
        );

        if (rows.length === 0) {
            throw new Error(
                "Commercial Impact CSV is empty."
            );
        }

        const requiredColumns = [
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
        ];

        const missing = requiredColumns.filter(
            column =>
                !Object.prototype.hasOwnProperty.call(
                    rows[0],
                    column
                )
        );

        if (missing.length > 0) {
            throw new Error(
                "Missing Commercial Impact columns: " +
                missing.join(", ")
            );
        }

        const validActivities =
            prepareActivities(rows);

        allOpportunities =
            deduplicateOpportunities(
                validActivities,
                "dpcr"
            );

        if (allOpportunities.length === 0) {
            throw new Error(
                "No opportunities matched dPCR attribution."
            );
        }

        populateYearFilter(
            "closed-year-filter",
            allOpportunities.filter(row =>
                isClosed(row["Opportunity Stage"])
            ),
            "_commercialDateInfo"
        );

        populateYearFilter(
            "open-year-filter",
            allOpportunities.filter(row =>
                isOpen(row["Opportunity Stage"])
            ),
            "_commercialDateInfo"
        );

        console.log(
            "Commercial Impact unique opportunities:",
            allOpportunities.length
        );

        refreshCommercialDashboard();

    } catch (error) {
        console.error(
            "Commercial Impact error:",
            error
        );

        [
            "closed-opportunity-count",
            "enabled-revenue",
            "win-rate",
            "open-opportunity-count",
            "open-pipeline",
            "weighted-revenue"
        ].forEach(id => {
            const element = document.getElementById(id);

            if (element) {
                element.textContent = "Data error";
            }
        });
    }
}


// ========================================
// GROWTH CREATION: PREPARE DATA
// ========================================

function prepareGrowthOpportunities(rows) {
    const uniqueOpportunities = new Map();

    rows.forEach(row => {
        const id = String(
            row["Opportunity ID"] || ""
        ).trim();

        const creator = normalizeFASName(
            row["Created By"]
        );

        if (
            !id ||
            !dpcrFASNames.has(creator) ||
            !isValidGrowthType(row)
        ) {
            return;
        }

        uniqueOpportunities.set(id, {
            ...row,

            _createdDateInfo: getDateInfo(
                row["Created Date"]
            ),

            _expectedCloseDateInfo: getDateInfo(
                row["Close Date"]
            ),

            // Actual Won/Lost date, with Close Date fallback.
            _wonLostDateInfo:
                getDateInfo(
                    row["Opportunity Won/Lost Date"]
                ) ||
                getDateInfo(
                    row["Close Date"]
                )
        });
    });

    return [...uniqueOpportunities.values()];
}


// ========================================
// GROWTH CREATION: SHARED TYPE FILTER
// ========================================

function matchesGrowthType(row) {
    const selectedType = getSelectValue(
        "growth-type-filter"
    );

    return (
        selectedType === "all" ||
        getOpportunityType(row) === selectedType
    );
}


// ========================================
// GROWTH CREATION: CREATED COUNT
// ========================================

// Filters:
// Created Year
// Created Quarter
// Opportunity Type

function getFilteredGrowthCreatedOpportunities() {
    const year = getSelectValue(
        "growth-created-year-filter"
    );

    const quarter = getSelectValue(
        "growth-created-quarter-filter"
    );

    return allGrowthOpportunities.filter(row =>
        matchesGrowthType(row) &&
        matchesPeriod(
            row._createdDateInfo,
            year,
            quarter
        )
    );
}


function refreshGrowthCreatedCount() {
    const opportunities =
        getFilteredGrowthCreatedOpportunities();

    setText(
        "growth-opportunities-created",
        opportunities.length.toLocaleString("en-US")
    );

    console.log(
        "Growth Creation opportunities created:",
        opportunities.length
    );
}


// ========================================
// GROWTH CREATION: OPEN PIPELINE
// ========================================

// Filters:
// Expected Close Year
// Expected Close Quarter
// Opportunity Type
//
// Created Year/Quarter do NOT affect pipeline.

function getFilteredGrowthOpenOpportunities() {
    const year = getSelectValue(
        "growth-open-year-filter"
    );

    const quarter = getSelectValue(
        "growth-open-quarter-filter"
    );

    return allGrowthOpportunities.filter(row =>
        isGrowthOpen(row["Stage"]) &&
        matchesGrowthType(row) &&
        matchesPeriod(
            row._expectedCloseDateInfo,
            year,
            quarter
        )
    );
}


function refreshGrowthOpenPipeline() {
    const opportunities =
        getFilteredGrowthOpenOpportunities();

    const openPipeline = opportunities.reduce(
        (total, row) =>
            total + parseNumber(
                row["Amount (converted)"]
            ),
        0
    );

    setText(
        "growth-open-pipeline",
        formatCurrency(openPipeline)
    );

    console.log("--- GROWTH CREATION OPEN PIPELINE ---");
    console.log("Open opportunities:", opportunities.length);
    console.log("Open Pipeline:", openPipeline);
}


// ========================================
// GROWTH CREATION: CLOSED FILTERS
// ========================================

// Filters:
// Won/Lost Year
// Won/Lost Quarter
// Opportunity Type
//
// Applies to Revenue Won and Conversion Rate.

function getFilteredGrowthClosedOpportunities() {
    const year = getSelectValue(
        "growth-closed-year-filter"
    );

    const quarter = getSelectValue(
        "growth-closed-quarter-filter"
    );

    return allGrowthOpportunities.filter(row =>
        isClosed(row["Stage"]) &&
        matchesGrowthType(row) &&
        matchesPeriod(
            row._wonLostDateInfo,
            year,
            quarter
        )
    );
}


// ========================================
// GROWTH CREATION: REVENUE WON
// ========================================

function refreshGrowthRevenueWon() {
    const opportunities =
        getFilteredGrowthClosedOpportunities();

    const revenueWon = opportunities
        .filter(row =>
            isWon(row["Stage"])
        )
        .reduce(
            (total, row) =>
                total + parseNumber(
                    row["Amount (converted)"]
                ),
            0
        );

    setText(
        "growth-revenue-won",
        formatCurrency(revenueWon)
    );

    console.log(
        "Growth Creation Revenue Won:",
        revenueWon
    );
}


// ========================================
// GROWTH CREATION: CONVERSION RATE
// ========================================

// Conversion = Won / (Won + Lost)
//
// PO received remains Open and is excluded
// from the conversion denominator.

function refreshGrowthConversionRate() {
    const opportunities =
        getFilteredGrowthClosedOpportunities();

    const wins = opportunities.filter(row =>
        isWon(row["Stage"])
    ).length;

    const losses = opportunities.filter(row =>
        isLost(row["Stage"])
    ).length;

    const totalClosed = wins + losses;

    const conversionRate =
        totalClosed > 0
            ? (wins / totalClosed) * 100
            : 0;

    setText(
        "growth-conversion-rate",
        conversionRate.toFixed(1) + "%"
    );

    console.log("--- GROWTH CREATION CONVERSION ---");
    console.log("Wins:", wins);
    console.log("Losses:", losses);
    console.log("Conversion Rate:", conversionRate);
}


// ========================================
// REFRESH GROWTH CREATION
// ========================================

function refreshGrowthClosedSection() {
    refreshGrowthRevenueWon();
    refreshGrowthConversionRate();
}


function refreshGrowthCreation() {
    refreshGrowthCreatedCount();
    refreshGrowthOpenPipeline();
    refreshGrowthClosedSection();
}


// ========================================
// LOAD GROWTH CREATION DATA
// ========================================

async function loadGrowthCreationData() {
    try {
        const response = await fetch(
            "./data/growth_creation.csv",
            { cache: "no-store" }
        );

        if (!response.ok) {
            throw new Error(
                "Could not load growth_creation.csv. HTTP " +
                response.status
            );
        }

        const rows = parseCSV(
            await response.text()
        );

        if (rows.length === 0) {
            throw new Error(
                "Growth Creation CSV is empty."
            );
        }

        const requiredColumns = [
            "Created By",
            "Opportunity ID",
            "Opportunity Type",
            "Stage",
            "Created Date",
            "Close Date",
            "Opportunity Won/Lost Date",
            "Amount (converted)"
        ];

        const missing = requiredColumns.filter(
            column =>
                !Object.prototype.hasOwnProperty.call(
                    rows[0],
                    column
                )
        );

        if (missing.length > 0) {
            throw new Error(
                "Missing Growth Creation columns: " +
                missing.join(", ")
            );
        }

        allGrowthOpportunities =
            prepareGrowthOpportunities(rows);

        if (allGrowthOpportunities.length === 0) {
            throw new Error(
                "No Growth Creation opportunities matched."
            );
        }

        // Created Year dropdown:
        // All eligible FAS-created opportunities.

        populateYearFilter(
            "growth-created-year-filter",
            allGrowthOpportunities,
            "_createdDateInfo"
        );

        // Expected Close Year dropdown:
        // Open opportunities only.

        populateYearFilter(
            "growth-open-year-filter",
            allGrowthOpportunities.filter(row =>
                isGrowthOpen(row["Stage"])
            ),
            "_expectedCloseDateInfo"
        );

        // Won/Lost Year dropdown:
        // Closed opportunities only.

        populateYearFilter(
            "growth-closed-year-filter",
            allGrowthOpportunities.filter(row =>
                isClosed(row["Stage"])
            ),
            "_wonLostDateInfo"
        );

        console.log("--- GROWTH CREATION ---");
        console.log(
            "Unique Growth Creation opportunities:",
            allGrowthOpportunities.length
        );

        refreshGrowthCreation();

    } catch (error) {
        console.error(
            "Growth Creation error:",
            error
        );

        [
            "growth-opportunities-created",
            "growth-open-pipeline",
            "growth-revenue-won",
            "growth-conversion-rate"
        ].forEach(id => {
            const element = document.getElementById(id);

            if (element) {
                element.textContent = "Data error";
            }
        });
    }
}


// ========================================
// INITIALIZE DASHBOARD
// ========================================

function initializeDashboard() {

    // ====================================
    // COMMERCIAL IMPACT FILTERS
    // ====================================

    addChangeListener(
        "opportunity-type-filter",
        refreshCommercialDashboard
    );

    addChangeListener(
        "closed-year-filter",
        refreshClosedSection
    );

    addChangeListener(
        "closed-quarter-filter",
        refreshClosedSection
    );

    addChangeListener(
        "open-year-filter",
        refreshOpenSection
    );

    addChangeListener(
        "open-quarter-filter",
        refreshOpenSection
    );


    // ====================================
    // GROWTH CREATION FILTERS
    // ====================================

    // Created Year/Quarter:
    // Opportunities Created only.

    addChangeListener(
        "growth-created-year-filter",
        refreshGrowthCreatedCount
    );

    addChangeListener(
        "growth-created-quarter-filter",
        refreshGrowthCreatedCount
    );


    // Opportunity Type:
    // All four Growth Creation KPIs.

    addChangeListener(
        "growth-type-filter",
        refreshGrowthCreation
    );


    // Expected Close Year/Quarter:
    // Open Pipeline only.

    addChangeListener(
        "growth-open-year-filter",
        refreshGrowthOpenPipeline
    );

    addChangeListener(
        "growth-open-quarter-filter",
        refreshGrowthOpenPipeline
    );


    // Won/Lost Year/Quarter:
    // Revenue Won + Conversion Rate only.

    addChangeListener(
        "growth-closed-year-filter",
        refreshGrowthClosedSection
    );

    addChangeListener(
        "growth-closed-quarter-filter",
        refreshGrowthClosedSection
    );


    // ====================================
    // LOAD BOTH SALESFORCE DATASETS
    // ====================================

    loadOpportunityData();

    loadGrowthCreationData();
}


// ========================================
// START LOGIN ONLY
// ========================================

// The CSV files are not requested by
// this JavaScript until successful login.
//
// This is NOT secure server-side access
// control for public GitHub Pages files.

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializeLogin
    );
} else {
    initializeLogin();
}
