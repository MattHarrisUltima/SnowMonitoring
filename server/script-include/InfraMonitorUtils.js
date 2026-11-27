/**
 * =============================================================================
 *  SCRIPT INCLUDE: InfraMonitorUtils            (JavaScript ES12 / ECMAScript 2021)
 * =============================================================================
 *
 *  REQUIREMENT
 *  -----------
 *  Your scoped application must run in ECMAScript 2021 mode:
 *    Application record (sys_app) → "JavaScript Mode" = "ECMAScript 2021 (ES12)"
 *    (Studio / App Engine Studio: File → Settings → JavaScript Mode)
 *  In "Compatibility" or "ES5 Standards" mode this file will not compile.
 *
 *  WHERE THIS GOES
 *  ---------------
 *  Record type     : Script Include  (sys_script_include)
 *  Application     : <your existing scoped app>        e.g. x_acme_infra
 *  Name            : InfraMonitorUtils                 (must match the variable below)
 *  API Name        : <scope>.InfraMonitorUtils         (auto)
 *  Accessible from : This application scope only
 *  Client callable : false
 *  Script          : paste this whole file
 *
 *  WHAT IT DOES
 *  ------------
 *  All data gathering for the Infrastructure Monitor. The Scripted REST
 *  resources in ../rest-resources/ are thin wrappers around these methods.
 *
 *  Tables read (global scope; see README "Cross-scope access"):
 *    sys_cluster_state       one row per application node
 *    sys_cluster_node_stats  periodic XML snapshot per node (memory, txns, ...)
 *    sys_trigger             scheduled jobs / scheduler queue
 *    syslog_transaction      transaction log (LARGE: always time-filtered)
 *
 *  ES12 FEATURES USED
 *  ------------------
 *  class syntax, const/let, arrow functions, template literals, destructuring,
 *  default parameters, spread, optional chaining (?.), nullish coalescing (??),
 *  for...of, Object.entries/fromEntries, String.replaceAll, numeric separators.
 *  Deliberately NOT used: class fields (static FOO = / #private, which are
 *  ES2022) and async/await, which isn't usable in server-side scripts.
 *
 *  WHY "var InfraMonitorUtils = class { ... }"
 *  -------------------------------------------
 *  The platform may evaluate a Script Include more than once in the same
 *  scope. A top-level `class X {}` or `const` would then throw a redeclaration
 *  error; `var` is safe to redeclare. Inside the class everything is ES12.
 *
 *  SECURITY NOTE
 *  -------------
 *  GlideRecord does NOT enforce table ACLs; the REST API ACL is the gate.
 *  Set CONFIG.useSecureGlide = true to query with GlideRecordSecure so each
 *  user's own table ACLs apply instead.
 * =============================================================================
 */
var InfraMonitorUtils = class {
    /* ---------------------------------------------------------------------- */
    /*  CONFIGURATION: tune these for your instance                          */
    /* ---------------------------------------------------------------------- */
    static get CONFIG() {
        return {
            /** Use GlideRecordSecure (honours ACLs) instead of GlideRecord. */
            useSecureGlide: false,

            tables: {
                nodes: 'sys_cluster_state',
                nodeStats: 'sys_cluster_node_stats',
                jobs: 'sys_trigger',
                transactions: 'syslog_transaction',
            },

            /** Field on sys_cluster_node_stats identifying the node (system_id or sys_cluster_state sys_id). */
            statsNodeField: 'node_id',
            /** Field on sys_cluster_node_stats holding the XML snapshot. */
            statsXmlField: 'stats',

            /** Hard limits so one request can't scan huge tables. */
            limits: {
                historyMaxHours: 72,
                historyMaxRows: 600,
                historyMaxPoints: 300,
                txnMaxMinutes: 1_440,
                slowTxnRows: 15,
                overdueRows: 15,
                overdueGraceSeconds: 60,
            },

            /**
             * Candidate XML tags per metric; first match wins. Names vary a
             * little by release: check GET .../debug/raw-stats and add yours.
             */
            metricTags: {
                memMaxMb: ['system.memory.max'],
                memTotalMb: ['system.memory.total'],
                memInUseMb: ['system.memory.in.use'],
                memFreeMb: ['system.memory.free'],
                memPctFree: ['system.memory.pct.free'],
                uptime: ['servlet.uptime'],
                started: ['servlet.started'],
                transactions: ['servlet.transactions'],
                errors: ['servlet.errors.handled', 'servlet.errors'],
                cancelled: ['servlet.cancelled.transactions'],
                buildTag: ['build.tag', 'servlet.build.tag'],
                hostname: ['servlet.hostname', 'system.hostname'],
                processors: ['system.processors', 'system.available.processors'],
                loadAverage: ['system.load.average'],
                sessions: ['servlet.active.sessions', 'session.count', 'sessions'],
            },

            /** Metrics converted to numbers (the rest stay strings). */
            numericMetrics: [
                'memMaxMb', 'memTotalMb', 'memInUseMb', 'memFreeMb', 'memPctFree',
                'transactions', 'errors', 'cancelled', 'processors', 'loadAverage', 'sessions',
            ],

            /** Element names representing one semaphore set. */
            semaphoreTags: ['semaphore', 'semaphore_set'],

            /** sys_trigger.state values. Labels are used if the display value can't be read. */
            jobStates: { '0': 'Ready', '1': 'Running', '2': 'Queued', '-1': 'Error' },
        };
    }

    constructor() {
        this.cfg = InfraMonitorUtils.CONFIG;
        this.T = this.cfg.tables;
        this.L = this.cfg.limits;
    }

    get type() {
        return 'InfraMonitorUtils';
    }

    /* ===================================================================== */
    /*  PUBLIC METHODS: one per REST resource                               */
    /* ===================================================================== */

    /**
     * All nodes with their latest parsed stats snapshot.
     * Used by: GET /nodes
     * @returns {{generatedAt:string, count:number, nodes:object[]}}
     */
    getNodes() {
        const gr = this._gr(this.T.nodes);
        gr.orderBy('system_id');
        gr.query();

        const nodes = [];
        while (gr.next()) {
            const row = this._nodeRow(gr);
            nodes.push({ ...row, stats: this._latestStats(row.systemId, row.sysId) });
        }
        return { generatedAt: this._now(), count: nodes.length, nodes };
    }

    /**
     * Time series for one node.
     * Used by: GET /nodes/{id}/history?hours=24
     * @param {string} id          system_id or sys_id of a sys_cluster_state row
     * @param {number|string} hours look-back window, clamped to 1..historyMaxHours
     * @returns {object|null} null when the node doesn't exist
     */
    getNodeHistory(id, hours) {
        const node = this._findNode(id);
        if (!node) return null;
        const h = this._clamp(hours, 24, 1, this.L.historyMaxHours);

        const gr = this._gr(this.T.nodeStats);
        this._addNodeFilter(gr, node.getValue('system_id'), node.getUniqueValue());
        gr.addQuery('sys_created_on', '>=', this._secondsAgo(h * 3_600));
        gr.orderByDesc('sys_created_on');
        gr.setLimit(this.L.historyMaxRows);
        gr.query();

        const rows = [];
        while (gr.next()) {
            const { capturedAt, metrics: m } = this.parseStats(
                gr.getValue(this.cfg.statsXmlField),
                gr.getValue('sys_created_on')
            );
            rows.push({
                t: capturedAt,
                memInUseMb: m.memInUseMb,
                memMaxMb: m.memMaxMb,
                transactions: m.transactions,
                errors: m.errors,
                sessions: m.sessions,
            });
        }
        rows.reverse(); // oldest first for charting

        return {
            node: this._nodeRow(node),
            hours: h,
            sampled: rows.length,
            points: this._downsample(rows, this.L.historyMaxPoints),
        };
    }

    /**
     * Scheduler overview from sys_trigger.
     * Used by: GET /scheduler
     */
    getScheduler() {
        const byState = this._groupCount(this.T.jobs, 'state').map(({ value, label, count }) => ({
            state: value,
            label: label ?? this.cfg.jobStates[value] ?? value,
            count,
        }));

        const runningByNode = this._groupCount(this.T.jobs, 'claimed_by', [['state', '1']]).map(
            ({ value, count }) => ({ node: value || '(unclaimed)', count })
        );

        const cutoff = this._secondsAgo(this.L.overdueGraceSeconds);
        const overdueFilter = [
            ['state', '0'],
            ['next_action', '<', cutoff],
        ];

        const oc = new GlideAggregate(this.T.jobs);
        this._applyFilters(oc, overdueFilter);
        oc.addAggregate('COUNT');
        oc.query();
        const overdueCount = oc.next() ? parseInt(oc.getAggregate('COUNT'), 10) : 0;

        const overdue = [];
        const od = this._gr(this.T.jobs);
        this._applyFilters(od, overdueFilter);
        od.orderBy('next_action');
        od.setLimit(this.L.overdueRows);
        od.query();
        while (od.next()) {
            overdue.push({
                sysId: od.getUniqueValue(),
                name: od.getValue('name'),
                nextAction: od.getValue('next_action'),
                priority: od.getValue('priority'),
                systemId: od.getValue('system_id'),
                triggerType: od.getDisplayValue('trigger_type'),
            });
        }

        return { generatedAt: this._now(), byState, runningByNode, overdueCount, overdue };
    }

    /**
     * Transaction volume and response times from syslog_transaction.
     * Used by: GET /transactions?minutes=60
     * @param {number|string} minutes look-back window, clamped to 5..txnMaxMinutes
     */
    getTransactions(minutes) {
        const mins = this._clamp(minutes, 60, 5, this.L.txnMaxMinutes);
        const since = this._secondsAgo(mins * 60);
        const timeFilter = [['sys_created_on', '>=', since]];

        // Per node: count, avg, max
        const perNode = [];
        let total = 0;
        const agg = new GlideAggregate(this.T.transactions);
        this._applyFilters(agg, timeFilter);
        agg.addAggregate('COUNT');
        agg.addAggregate('AVG', 'response_time');
        agg.addAggregate('MAX', 'response_time');
        agg.groupBy('system_id');
        agg.query();
        while (agg.next()) {
            const count = parseInt(agg.getAggregate('COUNT'), 10);
            total += count;
            perNode.push({
                systemId: agg.getValue('system_id') || '(unknown)',
                count,
                avgMs: this._toNum(agg.getAggregate('AVG', 'response_time')),
                maxMs: this._toNum(agg.getAggregate('MAX', 'response_time')),
            });
        }

        // Per transaction type: count, avg
        const byType = [];
        const tt = new GlideAggregate(this.T.transactions);
        this._applyFilters(tt, timeFilter);
        tt.addAggregate('COUNT');
        tt.addAggregate('AVG', 'response_time');
        tt.groupBy('type');
        tt.query();
        while (tt.next()) {
            byType.push({
                type: this._aggDisplay(tt, 'type') ?? (tt.getValue('type') || '(none)'),
                count: parseInt(tt.getAggregate('COUNT'), 10),
                avgMs: this._toNum(tt.getAggregate('AVG', 'response_time')),
            });
        }

        // Slowest individual transactions
        const slowest = [];
        const gr = this._gr(this.T.transactions);
        this._applyFilters(gr, timeFilter);
        gr.orderByDesc('response_time');
        gr.setLimit(this.L.slowTxnRows);
        gr.query();
        while (gr.next()) {
            slowest.push({
                sysId: gr.getUniqueValue(),
                url: gr.getValue('url'),
                responseMs: this._toNum(gr.getValue('response_time')),
                systemId: gr.getValue('system_id'),
                user: gr.getValue('sys_created_by'),
                at: gr.getValue('sys_created_on'),
            });
        }

        return { generatedAt: this._now(), minutes: mins, total, perNode, byType, slowest };
    }

    /**
     * Raw stats XML for one node, used to tune CONFIG.metricTags.
     * Used by: GET /debug/raw-stats?node=<system_id>
     * @param {string} [systemId] defaults to the first node found
     * @returns {object|null} null when no snapshot exists
     */
    getRawStats(systemId) {
        let sysId;
        if (!systemId) {
            const n = this._gr(this.T.nodes);
            n.setLimit(1);
            n.query();
            if (n.next()) {
                systemId = n.getValue('system_id');
                sysId = n.getUniqueValue();
            }
        }
        const rec = this._latestStatsRecord(systemId, sysId);
        if (!rec) return null;
        return {
            systemId,
            capturedAt: rec.getValue('sys_created_on'),
            xml: rec.getValue(this.cfg.statsXmlField),
        };
    }

    /* ===================================================================== */
    /*  STATS PARSING                                                        */
    /* ===================================================================== */

    /**
     * Turn one XML snapshot into { capturedAt, metrics, semaphores }.
     * Public so you can test it from Scripts - Background:
     *   const u = new InfraMonitorUtils();
     *   gs.info(JSON.stringify(u.parseStats(xmlString)));
     */
    parseStats(xml = '', capturedAt = null) {
        const src = xml ?? '';
        const { metricTags, numericMetrics, semaphoreTags } = this.cfg;

        const metrics = Object.fromEntries(
            Object.entries(metricTags).map(([key, tags]) => {
                const raw = this._firstTag(src, tags);
                return [key, numericMetrics.includes(key) ? this._toNum(raw) : raw];
            })
        );

        // Derive "in use" if only total/free are reported.
        if (metrics.memInUseMb === null && metrics.memTotalMb !== null && metrics.memFreeMb !== null) {
            metrics.memInUseMb = metrics.memTotalMb - metrics.memFreeMb;
        }

        let semaphores = [];
        for (const tag of semaphoreTags) {
            semaphores = this._elements(src, tag).map(({ attrs, children }) => {
                const { name, id, ...values } = { ...attrs, ...children };
                return { name: name ?? id ?? tag, values };
            });
            if (semaphores.length) break;
        }

        return { capturedAt, metrics, semaphores };
    }

    /* ===================================================================== */
    /*  PRIVATE HELPERS                                                      */
    /*  Underscore prefix by convention: true #private members are ES2022    */
    /*  and not available in ES12 mode.                                      */
    /* ===================================================================== */

    /** GlideRecord or GlideRecordSecure, per CONFIG.useSecureGlide. */
    _gr(table) {
        return this.cfg.useSecureGlide ? new GlideRecordSecure(table) : new GlideRecord(table);
    }

    _nodeRow(gr) {
        return {
            sysId: gr.getUniqueValue(),
            systemId: gr.getValue('system_id'),
            nodeId: gr.getValue('node_id'),
            status: gr.getValue('status'),
            schedulers: gr.getValue('schedulers'),
            nodeType: gr.getValue('node_type'),
            mostRecentMessage: gr.getValue('most_recent_message'),
            lastUpdated: gr.getValue('sys_updated_on'),
        };
    }

    _findNode(id) {
        if (!id) return null;
        const gr = this._gr(this.T.nodes);
        gr.addQuery('system_id', id).addOrCondition('sys_id', id);
        gr.setLimit(1);
        gr.query();
        return gr.next() ? gr : null;
    }

    /** Match a stats row by node system_id OR by the sys_cluster_state sys_id. */
    _addNodeFilter(gr, systemId, nodeSysId) {
        const field = this.cfg.statsNodeField;
        const cond = gr.addQuery(field, systemId);
        if (nodeSysId) cond.addOrCondition(field, nodeSysId);
    }

    _latestStatsRecord(systemId, nodeSysId) {
        if (!systemId && !nodeSysId) return null;
        const gr = this._gr(this.T.nodeStats);
        this._addNodeFilter(gr, systemId || nodeSysId, nodeSysId);
        gr.orderByDesc('sys_created_on');
        gr.setLimit(1);
        gr.query();
        return gr.next() ? gr : null;
    }

    _latestStats(systemId, nodeSysId) {
        const gr = this._latestStatsRecord(systemId, nodeSysId);
        return gr ? this.parseStats(gr.getValue(this.cfg.statsXmlField), gr.getValue('sys_created_on')) : null;
    }

    /**
     * Apply [field, value] or [field, operator, value] filters to a GlideRecord/GlideAggregate.
     * @param {GlideRecord|GlideAggregate} gr
     * @param {Array<Array>} filters
     */
    _applyFilters(gr, filters = []) {
        for (const f of filters) gr.addQuery(...f);
    }

    /**
     * COUNT grouped by one field.
     * @returns {{value:string, label:string|null, count:number}[]}
     */
    _groupCount(table, field, filters = []) {
        const out = [];
        const ga = new GlideAggregate(table);
        this._applyFilters(ga, filters);
        ga.addAggregate('COUNT');
        ga.groupBy(field);
        ga.query();
        while (ga.next()) {
            out.push({
                value: ga.getValue(field),
                label: this._aggDisplay(ga, field),
                count: parseInt(ga.getAggregate('COUNT'), 10),
            });
        }
        return out;
    }

    /** Display value of a group-by field, if the scoped API supports it. */
    _aggDisplay(agg, field) {
        try {
            return agg.getDisplayValue(field) || null;
        } catch (e) {
            return null;
        }
    }

    _now() {
        return new GlideDateTime().getValue(); // UTC "yyyy-MM-dd HH:mm:ss"
    }

    _secondsAgo(seconds) {
        const gdt = new GlideDateTime();
        gdt.addSeconds(-seconds);
        return gdt;
    }

    _clamp(value, def, min, max) {
        const n = Number.parseInt(value ?? def, 10);
        return Math.max(min, Math.min(max, Number.isNaN(n) ? def : n));
    }

    /** Parse a number, tolerating "1,024" or "1024 MB". */
    _toNum(v) {
        if (v === null || v === undefined || v === '') return null;
        const n = Number.parseFloat(String(v).replaceAll(',', '').replace(/[^\d.\-eE]/g, ''));
        return Number.isNaN(n) ? null : n;
    }

    /** Keep at most `max` evenly spaced points, always including the last. */
    _downsample(rows, max) {
        if (rows.length <= max) return rows;
        const step = rows.length / max;
        const out = Array.from({ length: max - 1 }, (_, i) => rows[Math.floor(i * step)]);
        out.push(rows[rows.length - 1]);
        return out;
    }

    /* ---- Minimal XML helpers (for the flat xmlstats-style snapshot) ---- */

    _escRe(s) {
        return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    _decode(s) {
        return String(s)
            .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
            .replaceAll('&lt;', '<')
            .replaceAll('&gt;', '>')
            .replaceAll('&quot;', '"')
            .replaceAll('&apos;', "'")
            .replaceAll('&amp;', '&')
            .trim();
    }

    _attrs(raw = '') {
        const attrs = {};
        const re = /([\w.:-]+)\s*=\s*"([^"]*)"/g;
        let m;
        while ((m = re.exec(raw ?? '')) !== null) attrs[m[1]] = this._decode(m[2]);
        return attrs;
    }

    /** Text of the first <tag>…</tag>, or the value="" attribute of <tag/>. */
    _tagText(xml, tag) {
        const t = this._escRe(tag);
        const m = new RegExp(`<${t}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</${t}>)`).exec(xml);
        if (!m) return null;
        const [, rawAttrs, inner] = m;
        if (inner !== undefined && inner !== null) return this._decode(inner);
        return this._attrs(rawAttrs).value ?? null;
    }

    _firstTag(xml, candidates) {
        for (const tag of candidates) {
            const v = this._tagText(xml, tag);
            if (v !== null && v !== '') return v;
        }
        return null;
    }

    /** All <tag> elements with their attributes and simple child values. */
    _elements(xml, tag) {
        const t = this._escRe(tag);
        const re = new RegExp(`<${t}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</${t}>)`, 'g');
        const childRe = /<([\w.:-]+)(?:\s[^>]*)?>([^<]*)<\/\1>/g;
        const out = [];
        let m;
        while ((m = re.exec(xml)) !== null) {
            const [, rawAttrs, inner = ''] = m;
            const children = {};
            let c;
            childRe.lastIndex = 0;
            while ((c = childRe.exec(inner)) !== null) children[c[1]] = this._decode(c[2]);
            out.push({ attrs: this._attrs(rawAttrs), children });
        }
        return out;
    }
};
