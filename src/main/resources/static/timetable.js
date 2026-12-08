/*
 * Timetable page behaviour (templates/timetable.peb).
 * The server renders one week of sessions; this script adds:
 *   - Day / Week views and day picking
 *   - "Required only" filter
 *   - live Done / Now / Next labels, the Up next card and free-time gaps
 *   - the details panel (bottom sheet on phones, side panel on desktop)
 *   - previous / next week links and an .ics download for "Add to calendar"
 * View and filter choices are remembered in localStorage.
 */
(function () {
    'use strict';

    const root = document.getElementById('tt');
    if (!root) return;

    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const DESKTOP = window.matchMedia('(min-width: 1000px)');
    const STORE_KEY = 'timetable-prefs';
    const CHECK_IN_URL = '/static/UNDER_CONSTRUCTION.html';
    const CHECK_IN_OPENS_MIN = 10;

    // ---------- helpers ----------

    const $ = (sel, el = document) => el.querySelector(sel);
    const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
    const pad = (n) => String(n).padStart(2, '0');
    const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const parseIsoDate = (s) => {
        const [y, m, d] = s.split('-').map(Number);
        return new Date(y, m - 1, d);
    };
    const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
    const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const minutesBetween = (a, b) => Math.round((b - a) / 60000);
    const duration = (mins) => {
        const h = Math.floor(mins / 60);
        const m = mins % 60;
        return [h ? `${h}h` : '', m ? `${m}m` : ''].filter(Boolean).join(' ') || '0m';
    };
    const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
    const shortDate = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
    const longDate = (d) => `${DAY_NAMES[d.getDay()]} ${shortDate(d)}`;
    const totalMinutes = (list) => list.reduce((sum, s) => sum + minutesBetween(s.start, s.end), 0);

    const prefs = (() => {
        try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; }
    })();
    const savePrefs = () => {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(prefs)); } catch (e) { /* storage unavailable */ }
    };

    // ---------- elements and data ----------

    const chips = $$('[data-day-btn]');
    const panels = $$('.day-panel');
    const viewButtons = $$('[data-view-btn]');
    const requiredToggle = $('#required-toggle');
    const summary = $('#summary');
    const upNext = $('#up-next');
    const details = $('#details');
    const detailsBody = $('#details-body');
    const detailsPlaceholder = $('#details-placeholder');
    const backdrop = $('#sheet-backdrop');

    const sessions = $$('.session').map((el) => ({
        el,
        id: el.dataset.id,
        start: new Date(el.dataset.start),
        end: new Date(el.dataset.end),
        module: el.dataset.module,
        title: el.dataset.title,
        type: el.dataset.type,
        room: el.dataset.room,
        lecturer: el.dataset.lecturer,
        required: el.dataset.required === 'true',
        day: Number(el.closest('.day-panel').dataset.day),
        badge: el.querySelector('[data-badge]'),
        status: 'later'
    }));

    const weekStart = parseIsoDate(root.dataset.weekStart);
    const dayDate = (i) => addDays(weekStart, i);
    const today = new Date();
    const todayIndex = chips.findIndex((chip) => chip.dataset.date === isoDate(today));

    const state = {
        view: prefs.view === 'week' ? 'week' : 'day',
        day: todayIndex >= 0 ? todayIndex : Math.max(0, panels.findIndex((p) => p.querySelector('.session'))),
        requiredOnly: prefs.requiredOnly === true,
        selectedId: null,
        current: null,
        next: null
    };

    const isVisible = (s) => !state.requiredOnly || s.required;
    const visibleIn = (day) => sessions.filter((s) => s.day === day && isVisible(s));
    const allVisible = () => sessions.filter(isVisible);
    const byId = (id) => sessions.find((s) => s.id === id) || null;

    // ---------- week header ----------

    function setUpWeek() {
        const monday = addDays(new Date(today.getFullYear(), today.getMonth(), today.getDate()), -((today.getDay() + 6) % 7));
        const offset = Math.round((weekStart - monday) / (7 * 86400000));
        const label = offset === 0 ? 'This week'
            : offset === 1 ? 'Next week'
            : offset === -1 ? 'Last week'
            : `Week of ${shortDate(weekStart)}`;
        const end = dayDate(4);
        const range = weekStart.getMonth() === end.getMonth()
            ? `${weekStart.getDate()} – ${end.getDate()} ${MONTHS[end.getMonth()]} ${end.getFullYear()}`
            : `${shortDate(weekStart)} – ${shortDate(end)} ${end.getFullYear()}`;

        $('#week-label').textContent = label;
        $('#week-range').textContent = range;
        $('#week-range-side').textContent = range;
        $('#prev-week').href = `/timetable?week=${isoDate(addDays(weekStart, -7))}`;
        $('#next-week').href = `/timetable?week=${isoDate(addDays(weekStart, 7))}`;

        const banner = $('#week-banner');
        banner.hidden = offset === 0;
        $('#week-banner-text').textContent = `Viewing ${label.charAt(0).toLowerCase()}${label.slice(1)}`;

        if (todayIndex >= 0) {
            const chip = chips[todayIndex];
            chip.classList.add('is-today');
            $('.day-chip__name', chip).textContent = 'Today';
        }
    }

    // ---------- live status: Done / Now / Next ----------

    function updateStatuses() {
        const now = new Date();
        const todayIso = isoDate(now);
        sessions.forEach((s) => {
            s.status = s.end <= now ? 'done' : s.start <= now ? 'now' : 'later';
        });

        const todays = allVisible().filter((s) => isoDate(s.start) === todayIso);
        state.current = todays.find((s) => s.status === 'now') || null;
        state.next = todays.find((s) => s.status === 'later') || null;

        sessions.forEach((s) => {
            const label = s.status === 'done' ? 'Done'
                : s.status === 'now' ? 'Now'
                : s === state.next ? 'Next' : '';
            s.el.classList.toggle('is-done', s.status === 'done');
            s.el.classList.toggle('is-now', s.status === 'now');
            s.el.classList.toggle('is-next', s === state.next);
            s.badge.textContent = label;
            s.badge.hidden = !label;
            s.badge.className = label ? `badge badge--${label.toLowerCase()}` : 'badge';
        });

        renderUpNext(now);
        const selected = byId(state.selectedId);
        if (selected) updateCheckIn(selected);
    }

    function renderUpNext(now) {
        const s = state.current || state.next;
        upNext.hidden = !s;
        if (!s) return;
        upNext.dataset.id = s.id;
        $('#up-next-label').textContent = state.current
            ? `Happening now · ends ${hhmm(s.end)}`
            : `Up next · in ${duration(minutesBetween(now, s.start))}`;
        $('#up-next-time').textContent = `${hhmm(s.start)} – ${hhmm(s.end)}`;
        $('#up-next-module').textContent = s.module;
        $('#up-next-meta').textContent = `${s.type} · ${s.room} · ${s.lecturer}`;
    }

    // ---------- free-time gaps between sessions ----------

    function renderGaps() {
        $$('.gap', root).forEach((g) => g.remove());
        panels.forEach((panel, day) => {
            const list = visibleIn(day);
            for (let k = 1; k < list.length; k++) {
                const free = minutesBetween(list[k - 1].end, list[k].start);
                if (free >= 30) {
                    const gap = document.createElement('div');
                    gap.className = 'gap';
                    gap.textContent = `Free · ${duration(free)}`;
                    list[k].el.before(gap);
                }
            }
        });
    }

    // ---------- main render ----------

    function render() {
        root.dataset.view = state.view;
        root.classList.toggle('is-required-only', state.requiredOnly);
        viewButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.viewBtn === state.view)));
        requiredToggle.setAttribute('aria-pressed', String(state.requiredOnly));

        chips.forEach((chip, i) => {
            const list = visibleIn(i);
            const text = list.length ? `${plural(list.length, 'session')} · ${duration(totalMinutes(list))}` : 'Free day';
            chip.setAttribute('aria-pressed', String(state.view === 'day' && i === state.day));
            chip.setAttribute('aria-label', `${i === todayIndex ? 'Today, ' : ''}${longDate(dayDate(i))}, ${plural(list.length, 'session')}`);
            $('[data-chip-meta]', chip).textContent = text;
        });

        panels.forEach((panel, i) => {
            const list = visibleIn(i);
            panel.classList.toggle('is-active', i === state.day);
            $('[data-day-title]', panel).textContent = `${i === todayIndex ? 'Today · ' : ''}${longDate(dayDate(i))}`;
            $('[data-day-meta]', panel).textContent = list.length
                ? `${plural(list.length, 'session')} · ${duration(totalMinutes(list))}`
                : 'Free';
            $('[data-empty]', panel).hidden = list.length > 0;
            const hiddenByFilter = state.requiredOnly && sessions.some((s) => s.day === i);
            $('[data-empty-text]', panel).textContent = hiddenByFilter
                ? 'Turn off “Required only” to see optional sessions.'
                : 'No sessions on this day.';
        });

        if (state.view === 'day') {
            const list = visibleIn(state.day);
            // \u2060 (word joiner) keeps "10:00–17:00" on one line
            summary.textContent = list.length
                ? `${plural(list.length, 'session')} · ${duration(totalMinutes(list))} · ${hhmm(list[0].start)}\u2060–\u2060${hhmm(list[list.length - 1].end)}`
                : 'Free day';
        } else {
            const list = allVisible();
            summary.textContent = `${plural(list.length, 'session')} · ${duration(totalMinutes(list))} this week`;
        }

        renderGaps();
        updateStatuses();
        syncSelection();
    }

    // ---------- details panel ----------

    function defaultSession() {
        const pool = state.view === 'day' ? visibleIn(state.day) : allVisible();
        return [state.current, state.next].find((s) => s && pool.includes(s))
            || pool.find((s) => s.status !== 'done')
            || pool[0]
            || null;
    }

    function syncSelection() {
        let s = byId(state.selectedId);
        if (s && !isVisible(s)) s = null;
        if (!s && DESKTOP.matches) s = defaultSession();
        state.selectedId = s ? s.id : null;
        fillDetails(s);
    }

    function fillDetails(s) {
        detailsBody.hidden = !s;
        detailsPlaceholder.hidden = !!s;
        sessions.forEach((x) => x.el.classList.toggle('is-selected', x === s));
        if (!s) return;

        const type = $('#details-type');
        type.textContent = s.type;
        type.className = `tag tag--type tag--${s.type.toLowerCase()}`;
        $('#details-required').hidden = !s.required;
        $('#details-module').textContent = s.module;
        $('#details-title').textContent = s.title;
        $('#details-when').textContent = `${longDate(s.start)}\n${hhmm(s.start)} – ${hhmm(s.end)} (${duration(minutesBetween(s.start, s.end))})`;
        $('#details-room').textContent = s.room;
        $('#details-lecturer').textContent = s.lecturer;
        $('#details-attendance').textContent = s.required ? 'Required — attendance is recorded' : 'Optional';
        $('#details-calendar-label').textContent = 'Add to calendar';
        updateCheckIn(s);
    }

    function updateCheckIn(s) {
        const link = $('#details-checkin');
        const now = new Date();
        const opens = new Date(s.start.getTime() - CHECK_IN_OPENS_MIN * 60000);
        if (now >= opens && now < s.end) {
            link.href = CHECK_IN_URL;
            link.removeAttribute('aria-disabled');
            link.textContent = 'Check in now';
        } else {
            link.removeAttribute('href');
            link.setAttribute('aria-disabled', 'true');
            const when = isoDate(opens) === isoDate(now) ? hhmm(opens) : `${DAY_NAMES[opens.getDay()].slice(0, 3)} ${hhmm(opens)}`;
            link.textContent = now >= s.end ? 'Session has finished' : `Check-in opens ${when}`;
        }
    }

    let lastFocus = null;

    function openSheet() {
        if (DESKTOP.matches) return;
        lastFocus = document.activeElement;
        details.classList.add('is-open');
        details.setAttribute('role', 'dialog');
        details.setAttribute('aria-modal', 'true');
        backdrop.hidden = false;
        document.body.classList.add('sheet-open');
        $('#details-close').focus({ preventScroll: true });
    }

    function closeSheet() {
        if (!details.classList.contains('is-open')) return;
        details.classList.remove('is-open');
        details.removeAttribute('role');
        details.removeAttribute('aria-modal');
        backdrop.hidden = true;
        document.body.classList.remove('sheet-open');
        if (lastFocus) lastFocus.focus({ preventScroll: true });
    }

    function showSession(s) {
        state.selectedId = s.id;
        fillDetails(s);
        openSheet();
    }

    // Keep Tab inside the sheet while it is open on phones.
    function trapFocus(e) {
        if (e.key !== 'Tab' || !details.classList.contains('is-open')) return;
        const focusable = $$('a[href], button:not([disabled])', details).filter((el) => el.offsetParent !== null);
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }

    // ---------- Add to calendar (.ics download) ----------

    const icsStamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const icsText = (v) => String(v).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

    function downloadIcs(s) {
        const lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//project2850//Timetable//EN',
            'CALSCALE:GREGORIAN',
            'BEGIN:VEVENT',
            `UID:${s.id}@project2850`,
            `DTSTAMP:${icsStamp(new Date())}`,
            `DTSTART:${icsStamp(s.start)}`,
            `DTEND:${icsStamp(s.end)}`,
            `SUMMARY:${icsText(`${s.module} ${s.type}`)}`,
            `LOCATION:${icsText(s.room)}`,
            `DESCRIPTION:${icsText(`${s.title} with ${s.lecturer}`)}`,
            'END:VEVENT',
            'END:VCALENDAR'
        ];
        const blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${s.module} ${isoDate(s.start)}.ics`.replace(/[^\w .-]/g, '');
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        $('#details-calendar-label').textContent = 'Calendar file downloaded';
    }

    // ---------- events ----------

    sessions.forEach((s) => s.el.addEventListener('click', () => showSession(s)));

    chips.forEach((chip, i) => chip.addEventListener('click', () => {
        state.day = i;
        state.view = 'day';
        state.selectedId = null;
        prefs.view = 'day';
        savePrefs();
        render();
    }));

    viewButtons.forEach((button) => button.addEventListener('click', () => {
        state.view = button.dataset.viewBtn;
        prefs.view = state.view;
        savePrefs();
        render();
    }));

    requiredToggle.addEventListener('click', () => {
        state.requiredOnly = !state.requiredOnly;
        prefs.requiredOnly = state.requiredOnly;
        savePrefs();
        render();
    });

    $('#up-next-open').addEventListener('click', () => {
        const s = byId(upNext.dataset.id);
        if (!s) return;
        if (state.view === 'day' && state.day !== s.day) {
            state.day = s.day;
            render();
        }
        showSession(s);
    });

    $('#details-close').addEventListener('click', closeSheet);
    backdrop.addEventListener('click', closeSheet);
    $('#details-calendar').addEventListener('click', () => {
        const s = byId(state.selectedId);
        if (s) downloadIcs(s);
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeSheet();
        trapFocus(e);
    });

    DESKTOP.addEventListener('change', () => {
        closeSheet();
        syncSelection();
    });

    // Refresh Done / Now / Next every minute while the page is open.
    setInterval(updateStatuses, 60000);

    setUpWeek();
    render();
})();
