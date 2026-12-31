/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM — TASKS MODULE
   Hairline task list, inline quick-add, subtasks, drag-drop
═══════════════════════════════════════════════════════════ */

const Tasks = {
    _delegated: false,
    _skipAnim: false,
    _confirmDeleteList: null,
    _confirmListTimer: null,

    _getLists() {
        if (!Array.isArray(State.data.lists) || !State.data.lists.length) {
            State.data.lists = ['My Tasks'];
        }
        return State.data.lists;
    },

    _captureScroll() {
        const scroller = document.querySelector('.page.active') || document.querySelector('.content');
        return scroller ? { el: scroller, top: scroller.scrollTop } : { el: null, top: window.scrollY };
    },

    _restoreScroll(snap) {
        if (!snap) return;
        if (snap.el) snap.el.scrollTop = snap.top;
        else window.scrollTo(0, snap.top);
    },

    getVisibleToday() {
        const today = Utils.today();
        return (State.data.tasks || []).filter(t =>
            !t.date ||
            t.date === today ||
            (t.date < today && !t.completed)
        );
    },

    getRepeatLabel(repeat) {
        const map = { none: '', daily: 'Daily', '2days': '2d', weekdays: 'Weekdays', weekly: 'Weekly' };
        if (map[repeat] !== undefined) return map[repeat];
        if (repeat?.startsWith('custom:')) return `${repeat.split(':')[1]}d`;
        return '';
    },

    taskHTML(task, index = 0, options = {}) {
        const isPreview = Boolean(options.preview);
        const animate = Boolean(options.animate);
        const today = Utils.today();
        const metaParts = [];

        if (task.date) {
            let label = '';
            if (task.date === today) label = 'Today';
            else if (task.date < today) label = 'Overdue';
            else {
                const d = new Date(task.date + 'T00:00:00');
                label = d.toLocaleDateString('en', { month: 'short', day: 'numeric' });
            }
            const isOverdue = task.date < today && !task.completed;
            metaParts.push(`<span class="task-meta-item ${isOverdue ? 'overdue' : ''}">${Icons.calendar(10)}<span>${label}</span></span>`);
        }

        if (task.time) {
            metaParts.push(`<span class="task-meta-item">${Icons.clock(10)}<span>${Utils.formatTime12(task.time)}</span></span>`);
        }

        const repeatLabel = this.getRepeatLabel(task.repeat);
        if (repeatLabel) {
            metaParts.push(`<span class="task-meta-item">${Icons.repeat(10)}<span>${repeatLabel}</span></span>`);
        }

        let subtasksHTML = '';
        let subtasksProgressHTML = '';
        if (task.subtasks?.length) {
            const doneCount = task.subtasks.filter(s => s.done).length;
            const percent = Math.round((doneCount / task.subtasks.length) * 100);

            if (isPreview) {
                metaParts.push(`<span class="task-meta-item tabular-nums">${doneCount}/${task.subtasks.length} steps</span>`);
            } else {
                subtasksProgressHTML = `
                <div class="task-steps-progress" title="${doneCount}/${task.subtasks.length} steps completed">
                    <div class="task-steps-progress-bar">
                        <div class="task-steps-progress-fill" style="width:${percent}%"></div>
                    </div>
                    <span class="task-steps-progress-text tabular-nums">${doneCount}/${task.subtasks.length} steps</span>
                </div>`;

                subtasksHTML = `<div class="task-subtasks">` +
                    task.subtasks.map((s, idx) => `
                        <div class="task-subtask">
                            <button type="button"
                                    class="subtask-checkbox ${s.done ? 'checked' : ''}"
                                    data-action="toggle-subtask"
                                    data-task-id="${task.id}"
                                    data-sub-idx="${idx}"
                                    aria-label="Toggle step ${Utils.escape(s.text)}"
                                    aria-pressed="${Boolean(s.done)}">
                                ${Icons.check(9)}
                            </button>
                            <span class="subtask-text ${s.done ? 'done' : ''}">${Utils.escape(s.text)}</span>
                        </div>
                    `).join('') +
                    `</div>`;
            }
        }

        const priority = task.priority && task.priority !== 'none' ? task.priority : '';
        const priorityDotHTML = priority
            ? `<span class="task-priority-dot priority-${priority}" title="${priority} priority" aria-label="${priority} priority"></span>`
            : '';

        const hasDetails = !isPreview && Boolean(task.notes || task.subtasks?.length);
        const expandChevronHTML = hasDetails
            ? `<span class="task-expand-chevron" aria-hidden="true">${Icons.chevronDown(12)}</span>`
            : '';

        const actionsHTML = isPreview ? '' : `
            <div class="task-actions">
                <button type="button" class="task-action-btn edit" data-action="edit-task" data-task-id="${task.id}" title="Edit task" aria-label="Edit task">
                    ${Icons.edit(13)}
                </button>
                <button type="button" class="task-action-btn delete" data-action="delete-task" data-task-id="${task.id}" title="Delete task" aria-label="Delete task">
                    ${Icons.trash(13)}
                </button>
            </div>`;

        const enterClass = animate && index < 6 ? 'row-enter' : '';
        const staggerAttr = animate && index < 6 ? `style="--stagger-i:${index}"` : '';

        return `
        <div class="task-item ${priority ? `priority-${priority}` : ''} ${task.completed ? 'completed' : ''} ${isPreview ? 'is-preview' : ''} ${enterClass}"
             data-id="${task.id}"
             ${isPreview ? '' : 'draggable="true"'}
             ${staggerAttr}>
            <button type="button"
                    class="task-checkbox ${task.completed ? 'checked' : ''}"
                    data-action="toggle-task"
                    data-task-id="${task.id}"
                    aria-label="${task.completed ? 'Mark incomplete' : 'Complete task'}: ${Utils.escape(task.text)}"
                    aria-pressed="${Boolean(task.completed)}">
                ${Icons.check(11)}
            </button>
            <div class="task-content" data-action="expand-task" data-task-id="${task.id}" ${isPreview ? 'role="link" tabindex="0"' : ''}>
                <div class="task-title-row">
                    <div class="task-title">${Utils.escape(task.text)}</div>
                    <div class="task-title-tail">
                        ${priorityDotHTML}
                        ${expandChevronHTML}
                    </div>
                </div>
                ${!isPreview && task.notes ? `<div class="task-notes">${Utils.escape(task.notes)}</div>` : ''}
                ${metaParts.length ? `<div class="task-meta">${metaParts.join('')}</div>` : ''}
                ${subtasksProgressHTML}
                ${subtasksHTML}
            </div>
            ${actionsHTML}
        </div>`;
    },

    /* ─── INLINE QUICK ADD ─── */
    quickAdd(text) {
        const title = (text || '').trim();
        if (!title) return;

        const targetList = (State.data.currentList && State.data.currentList !== 'All')
            ? State.data.currentList
            : (State.data.lists[0] || 'My Tasks');

        State.data.tasks.unshift({
            id: Utils.generateId('task'),
            repeatGroupId: Utils.generateId('rg'),
            text: title,
            notes: '',
            date: Utils.today(),
            time: '',
            priority: 'none',
            list: targetList,
            subtasks: [],
            repeat: 'none',
            completed: false,
            completedAt: null,
            createdAt: Date.now()
        });

        Storage.save();
        this.render({ silent: true });
        if (typeof Home !== 'undefined') Home.render({ silent: true });
        if (typeof Nav !== 'undefined') Nav.updateBadges();
        Sound.success();
        Toast.show('Task added');

        const input = document.getElementById('taskQuickAddInput');
        if (input) {
            input.value = '';
            input.focus();
        }
    },

    /* ─── DRAG & DROP ─── */
    dragStart(e, id) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', id);
        e.currentTarget.classList.add('dragging');
    },

    dragOver(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        const taskItem = e.currentTarget.closest('.task-item');
        if (taskItem && !taskItem.classList.contains('dragging')) {
            taskItem.classList.add('drag-over');
        }
    },

    dragLeave(e) {
        const taskItem = e.currentTarget.closest('.task-item');
        if (taskItem && !taskItem.contains(e.relatedTarget)) {
            taskItem.classList.remove('drag-over');
        }
    },

    dragDrop(e, targetId) {
        e.preventDefault();
        const taskItem = e.currentTarget.closest('.task-item');
        taskItem?.classList.remove('drag-over');

        const id = e.dataTransfer.getData('text/plain');
        if (!id || id === targetId) return;

        const tasks = State.data.tasks;
        const dragIndex   = tasks.findIndex(t => t.id === id);
        const targetIndex = tasks.findIndex(t => t.id === targetId);

        if (dragIndex !== -1 && targetIndex !== -1) {
            const [draggedTask] = tasks.splice(dragIndex, 1);
            tasks.splice(targetIndex, 0, draggedTask);
            Storage.save();
            this.render();
            if (typeof Home !== 'undefined') Home.renderTaskPreview(this.getVisibleToday());
            Sound.click();
        }
    },

    dragEnd() {
        document.querySelectorAll('.task-item.dragging').forEach(el => el.classList.remove('dragging'));
        document.querySelectorAll('.task-item.drag-over').forEach(el => el.classList.remove('drag-over'));
    },

    toggleExpand(e, taskId) {
        if (e.target.closest('.task-checkbox') ||
            e.target.closest('.subtask-checkbox') ||
            e.target.closest('.task-actions') ||
            e.target.closest('.task-action-btn')) {
            return;
        }

        const taskItem = e.target.closest('.task-item');
        if (!taskItem || taskItem.classList.contains('is-preview')) {
            if (typeof Nav !== 'undefined' && State.currentPage === 'home') {
                const task = State.data.tasks.find(t => t.id === taskId);
                if (task && State.data.currentList !== 'All' && State.data.currentList !== task.list) {
                    State.data.currentList = task.list || 'All';
                }
                Nav.go('tasks');
                requestAnimationFrame(() => {
                    const target = document.querySelector(`.page[data-page="tasks"] .task-item[data-id="${taskId}"]`);
                    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                });
                return;
            }
            this.openEdit(taskId);
            return;
        }

        const hasDetails = taskItem.querySelector('.task-notes') || taskItem.querySelector('.task-subtasks');
        if (hasDetails) {
            e.stopPropagation();
            taskItem.classList.toggle('expanded');
            Sound.click();
        } else {
            this.openEdit(taskId);
        }
    },

    render(opts = {}) {
        const shouldAnimate = !opts.silent && !this._skipAnim;
        this._skipAnim = false;
        const scrollSnap = opts.silent ? this._captureScroll() : null;
        const todayTasks = this.getVisibleToday();
        const lists = this._getLists();
        const listsWithTasks = lists.filter(l => todayTasks.some(t => t.list === l));
        const tabs = ['All', ...listsWithTasks];

        if (!tabs.includes(State.data.currentList)) State.data.currentList = 'All';

        const taskTabsEl = document.getElementById('taskTabs');
        if (taskTabsEl) {
            taskTabsEl.innerHTML = tabs.map(list => {
                const count = list === 'All'
                    ? todayTasks.filter(t => !t.completed).length
                    : todayTasks.filter(t => t.list === list && !t.completed).length;

                const isActive = list === State.data.currentList;
                const canDelete = isActive && list !== 'All' && lists.length > 1;
                const isConfirming = canDelete && this._confirmDeleteList === list;
                const deleteBtn = canDelete
                    ? `<span class="tab-delete-btn ${isConfirming ? 'confirming' : ''}" data-action="delete-list" data-list="${Utils.escape(list)}" role="button" tabindex="0" title="${isConfirming ? 'Click again to delete list' : 'Delete list'}" aria-label="Delete list ${Utils.escape(list)}">${isConfirming ? 'Delete?' : '×'}</span>`
                    : '';

                return `
                <button type="button" class="tab ${isActive ? 'active' : ''}" data-action="set-list" data-list="${Utils.escape(list)}">
                    <span class="tab-label">${Utils.escape(list)}</span>
                    ${count ? `<span class="tab-count">${count}</span>` : ''}
                    ${deleteBtn}
                </button>`;
            }).join('');
        }

        const filtered = State.data.currentList === 'All'
            ? todayTasks
            : todayTasks.filter(t => t.list === State.data.currentList);

        const activeFilter = State.data.settings?.taskFilter || 'all';
        const totalCount = filtered.length;
        const completedCount = filtered.filter(t => t.completed).length;
        const pct = totalCount ? Math.round((completedCount / totalCount) * 100) : 0;

        const toolsBar = document.getElementById('taskToolsBar');
        if (toolsBar) {
            toolsBar.innerHTML = `
            <div class="task-progress-kpi">
                <span class="task-progress-kpi-text">${completedCount}/${totalCount}</span>
                <div class="task-progress-kpi-bar-container" aria-hidden="true">
                    <div class="task-progress-kpi-bar-fill" style="width:${pct}%"></div>
                </div>
                <span class="task-progress-kpi-pct">${pct}%</span>
            </div>
            <div class="task-filter-group" role="tablist" aria-label="Task filter">
                <button type="button" class="task-filter-btn ${activeFilter === 'all' ? 'active' : ''}" data-action="set-filter" data-filter="all">All</button>
                <button type="button" class="task-filter-btn ${activeFilter === 'pending' ? 'active' : ''}" data-action="set-filter" data-filter="pending">Open</button>
                <button type="button" class="task-filter-btn ${activeFilter === 'high' ? 'active' : ''}" data-action="set-filter" data-filter="high">High</button>
            </div>`;
        }

        let renderTasks = filtered;
        if (activeFilter === 'pending') renderTasks = filtered.filter(t => !t.completed);
        else if (activeFilter === 'high') renderTasks = filtered.filter(t => t.priority === 'high');

        const container = document.getElementById('tasksContainer');
        if (!container) return;

        const quickAddPlaceholder = State.data.currentList !== 'All'
            ? `Add to ${State.data.currentList}...`
            : 'Add a task for today...';

        const quickAddHTML = `
        <form class="task-inline-add" id="taskQuickAddForm" autocomplete="off">
            <span class="task-inline-add-icon" aria-hidden="true">${Icons.plus(14)}</span>
            <input type="text"
                   class="task-inline-add-input"
                   id="taskQuickAddInput"
                   placeholder="${Utils.escape(quickAddPlaceholder)}"
                   maxlength="120"
                   aria-label="Quick add task">
            <button type="submit" class="task-inline-add-btn">Add</button>
        </form>`;

        if (!renderTasks.length) {
            const emptyMsg = activeFilter === 'pending'
                ? 'No open tasks.'
                : activeFilter === 'high'
                    ? 'No high-priority tasks today.'
                    : 'Nothing scheduled yet. Add a task above.';

            container.innerHTML = `${quickAddHTML}
            <div class="empty-state">
                <div class="empty-icon">${Icons.tasks(40)}</div>
                <p>${emptyMsg}</p>
            </div>`;
            return;
        }

        const openTasks = Utils.sortTasks(renderTasks.filter(t => !t.completed));
        const doneTasks = renderTasks.filter(t => t.completed);

        const openHTML = openTasks.length
            ? `<div class="task-list-frame">${openTasks.map((t, i) => this.taskHTML(t, i, { animate: shouldAnimate })).join('')}</div>`
            : '';

        const doneHTML = doneTasks.length
            ? `<div class="task-group-label">Completed <span class="tabular-nums">${doneTasks.length}</span></div>
               <div class="task-list-frame is-completed">${doneTasks.map((t, i) => this.taskHTML(t, i, { animate: false })).join('')}</div>`
            : '';

        const hintHTML = openTasks.length > 1
            ? `<div class="sorting-hint">${Icons.info(11)}<span>Drag to reorder · overdue stays pinned</span></div>`
            : '';

        container.innerHTML = quickAddHTML + openHTML + doneHTML + hintHTML;
        this._attachDragEvents(container);
        if (scrollSnap) this._restoreScroll(scrollSnap);
    },

    _attachDragEvents(container) {
        container.querySelectorAll('.task-item[draggable="true"]').forEach(item => {
            const id = item.dataset.id;
            item.ondragstart = (e) => this.dragStart(e, id);
            item.ondragover  = (e) => this.dragOver(e);
            item.ondragleave = (e) => this.dragLeave(e);
            item.ondrop      = (e) => this.dragDrop(e, id);
            item.ondragend   = ()  => this.dragEnd();
        });
    },

    setList(list) {
        State.data.currentList = list;
        Storage.save();
        this.render();
        Sound.click();
    },

    setFilter(filter) {
        if (!State.data.settings) State.data.settings = {};
        State.data.settings.taskFilter = filter;
        Storage.save();
        this.render();
        Sound.click();
    },

    createList() {
        const input = document.getElementById('newListInput');
        const name = input?.value.trim();
        if (!name) {
            input?.focus();
            return;
        }
        const lists = this._getLists();
        const lower = name.toLowerCase();
        if (lower === 'all') {
            Toast.show('"All" is reserved');
            return;
        }
        if (lists.some(l => l.toLowerCase() === lower)) {
            Toast.show('List already exists');
            return;
        }

        lists.push(name);
        State.data.currentList = name;
        if (input) input.value = '';
        Storage.save();
        this.render({ silent: true });
        Sound.success();
        Toast.show('List created');
    },

    deleteList(name) {
        const lists = this._getLists();
        if (!name || name === 'All' || lists.length <= 1 || !lists.includes(name)) return;

        if (this._confirmDeleteList !== name) {
            this._confirmDeleteList = name;
            clearTimeout(this._confirmListTimer);
            this._confirmListTimer = setTimeout(() => {
                this._confirmDeleteList = null;
                this.render({ silent: true });
            }, 3500);
            this.render({ silent: true });
            return;
        }

        clearTimeout(this._confirmListTimer);
        this._confirmDeleteList = null;
        const remaining = lists.filter(l => l !== name);
        const fallback = remaining[0] || 'My Tasks';
        State.data.lists = remaining;
        // Reassign tasks safely so nothing is orphaned or lost
        (State.data.tasks || []).forEach(t => {
            if (t.list === name) t.list = fallback;
        });
        State.data.currentList = 'All';
        Storage.save();
        this.render({ silent: true });
        if (typeof Home !== 'undefined') Home.render({ silent: true });
        Sound.delete();
        Toast.show(`List deleted · tasks moved to ${fallback}`);
    },

    openAddModal() {
        State.editingTaskId = null;
        document.getElementById('taskModalTitle').textContent = 'New Task';
        document.getElementById('taskSubmitBtn').textContent = 'Add Task';
        document.getElementById('taskDeleteBtn').style.display = 'none';

        document.getElementById('taskTitleInput').value = '';
        document.getElementById('taskNotesInput').value = '';
        document.getElementById('taskDateInput').value = Utils.today();
        document.getElementById('taskTimeInput').value = '';
        document.getElementById('taskPrioritySelect').value = 'none';
        document.getElementById('editingTaskId').value = '';

        State.selectedRepeat = 'none';
        State.tempSubtasks = [];

        this.populateListSelect(State.data.currentList !== 'All' ? State.data.currentList : null);
        this.renderRepeatPills();
        this.renderSubtasks();
        document.getElementById('customRepeatRow')?.classList.remove('show');
        document.getElementById('addTaskModal')?.classList.add('on');
        setTimeout(() => document.getElementById('taskTitleInput')?.focus(), 180);
        Sound.open();
    },

    openEdit(taskId) {
        const task = State.data.tasks.find(t => t.id === taskId);
        if (!task) return;

        State.editingTaskId = taskId;
        document.getElementById('taskModalTitle').textContent = 'Edit Task';
        document.getElementById('taskSubmitBtn').textContent = 'Save Changes';
        document.getElementById('taskDeleteBtn').style.display = 'block';

        document.getElementById('taskTitleInput').value = task.text || '';
        document.getElementById('taskNotesInput').value = task.notes || '';
        document.getElementById('taskDateInput').value = task.date || '';
        document.getElementById('taskTimeInput').value = task.time || '';
        document.getElementById('taskPrioritySelect').value = task.priority || 'none';
        document.getElementById('editingTaskId').value = taskId;

        State.selectedRepeat = task.repeat || 'none';
        if (State.selectedRepeat.startsWith('custom:')) {
            const daysEl = document.getElementById('customRepeatDays');
            if (daysEl) daysEl.value = State.selectedRepeat.split(':')[1];
            State.selectedRepeat = 'custom';
        }

        State.tempSubtasks = task.subtasks ? Utils.clone(task.subtasks) : [];

        this.populateListSelect(task.list);
        this.renderRepeatPills();
        this.renderSubtasks();
        document.getElementById('customRepeatRow')?.classList.toggle('show', State.selectedRepeat === 'custom');
        document.getElementById('addTaskModal')?.classList.add('on');
        Sound.open();
    },

    populateListSelect(selected = null) {
        const select = document.getElementById('taskListSelect');
        if (!select) return;
        select.innerHTML = State.data.lists.map(l =>
            `<option value="${Utils.escape(l)}" ${l === selected ? 'selected' : ''}>${Utils.escape(l)}</option>`
        ).join('');
    },

    renderRepeatPills() {
        const options = [
            ['none', 'Never'], ['daily', 'Daily'], ['2days', '2 Days'],
            ['weekdays', 'Weekdays'], ['weekly', 'Weekly'], ['custom', 'Custom']
        ];

        const container = document.getElementById('repeatPills');
        if (!container) return;
        container.innerHTML = options.map(([val, label]) => `
            <button type="button" class="pill ${State.selectedRepeat === val ? 'active' : ''}" data-action="set-repeat" data-repeat="${val}">
                ${label}
            </button>
        `).join('');
    },

    setRepeat(repeat) {
        State.selectedRepeat = repeat;
        this.renderRepeatPills();
        document.getElementById('customRepeatRow')?.classList.toggle('show', repeat === 'custom');
        Sound.click();
    },

    addTempSubtask() {
        const input = document.getElementById('subtaskInput');
        const text = input?.value.trim();
        if (!text) return;

        State.tempSubtasks.push({ text, done: false });
        if (input) input.value = '';
        this.renderSubtasks();
        Sound.click();
    },

    renderSubtasks() {
        const container = document.getElementById('subtasksList');
        if (!container) return;
        container.innerHTML = State.tempSubtasks.map((s, i) => `
            <div class="subtask-item">
                <span>${Utils.escape(s.text)}</span>
                <button type="button" class="subtask-remove-btn" data-action="remove-subtask" data-idx="${i}" aria-label="Remove step">
                    ${Icons.close(12)}
                </button>
            </div>
        `).join('');
    },

    removeTempSubtask(i) {
        State.tempSubtasks.splice(i, 1);
        this.renderSubtasks();
        Sound.delete();
    },

    submitTask() {
        const titleEl = document.getElementById('taskTitleInput');
        const title = titleEl?.value.trim();
        if (!title) { titleEl?.focus(); return; }

        let repeat = State.selectedRepeat;
        if (repeat === 'custom') {
            repeat = 'custom:' + (parseInt(document.getElementById('customRepeatDays')?.value, 10) || 3);
        }

        const taskData = {
            text:     title,
            notes:    document.getElementById('taskNotesInput')?.value.trim() || '',
            date:     document.getElementById('taskDateInput')?.value || '',
            time:     document.getElementById('taskTimeInput')?.value || '',
            priority: document.getElementById('taskPrioritySelect')?.value || 'none',
            list:     document.getElementById('taskListSelect')?.value || State.data.lists[0] || 'My Tasks',
            subtasks: Utils.clone(State.tempSubtasks),
            repeat
        };

        if (State.editingTaskId) {
            const task = State.data.tasks.find(t => t.id === State.editingTaskId);
            if (task) {
                Object.assign(task, taskData);
                Toast.show('Task updated');
            }
        } else {
            State.data.tasks.unshift({
                id: Utils.generateId('task'),
                repeatGroupId: Utils.generateId('rg'),
                ...taskData,
                completed: false,
                completedAt: null,
                createdAt: Date.now()
            });
            Toast.show('Task added');
        }

        Storage.save();
        document.getElementById('addTaskModal')?.classList.remove('on');
        this.render();
        if (typeof Home !== 'undefined') Home.render();
        if (typeof Nav !== 'undefined') Nav.updateBadges();
        Sound.success();
    },

    deleteFromModal() {
        if (State.editingTaskId) {
            this.remove(State.editingTaskId);
            document.getElementById('addTaskModal')?.classList.remove('on');
        }
    },

    toggle(id) {
        const task = State.data.tasks.find(t => t.id === id);
        if (!task) return;

        task.completed = !task.completed;
        task.completedAt = task.completed ? Date.now() : null;

        if (task.completed) {
            State.data.totalTasksCompleted = (State.data.totalTasksCompleted || 0) + 1;
        } else {
            State.data.totalTasksCompleted = Math.max(0, (State.data.totalTasksCompleted || 0) - 1);
        }

        if (typeof Level !== 'undefined') Level.update();
        Storage.save();

        const syncViews = () => {
            this.render({ silent: true });
            if (typeof Home !== 'undefined') Home.render({ silent: true });
            if (typeof Nav !== 'undefined') Nav.updateBadges();
            if (State.currentPage === 'report' && typeof Report !== 'undefined') Report.render();
        };

        if (task.completed) {
            Sound.success();
            document.querySelectorAll(`.task-item[data-id="${id}"]`).forEach(el => {
                el.classList.add('completing');
                const cb = el.querySelector('.task-checkbox');
                if (cb) {
                    cb.classList.add('checked');
                    cb.setAttribute('aria-pressed', 'true');
                }
            });
            setTimeout(syncViews, 160);
        } else {
            Sound.click();
            syncViews();
        }
    },

    toggleSubtask(taskId, subIndex) {
        const task = State.data.tasks.find(t => t.id === taskId);
        if (!task?.subtasks?.[subIndex]) return;

        task.subtasks[subIndex].done = !task.subtasks[subIndex].done;
        Storage.save();
        this.render({ silent: true });
        Sound.click();
    },

    remove(id) {
        const removedIndex = State.data.tasks.findIndex(t => t.id === id);
        if (removedIndex === -1) return;
        const removedTask = State.data.tasks[removedIndex];

        State.data.tasks.splice(removedIndex, 1);
        Storage.save();
        this.render({ silent: true });
        if (typeof Home !== 'undefined') Home.render({ silent: true });
        if (typeof Nav !== 'undefined') Nav.updateBadges();
        if (State.currentPage === 'report' && typeof Report !== 'undefined') Report.render();
        Sound.delete();

        if (typeof Toast !== 'undefined' && Toast.showUndo) {
            let restored = false;
            Toast.showUndo('Task removed', () => {
                if (restored) return;
                restored = true;
                const insertAt = Math.max(0, Math.min(removedIndex, State.data.tasks.length));
                State.data.tasks.splice(insertAt, 0, removedTask);
                Storage.save();
                this.render({ silent: true });
                if (typeof Home !== 'undefined') Home.render({ silent: true });
                if (typeof Nav !== 'undefined') Nav.updateBadges();
                if (State.currentPage === 'report' && typeof Report !== 'undefined') Report.render();
                Sound.success();
                Toast.show('Task restored');
            });
            // Keep undo window at a full 5 seconds
            clearTimeout(Toast.undoTimeout);
            Toast.undoTimeout = setTimeout(() => {
                const el = document.getElementById('toast');
                el?.classList.remove('show', 'has-undo');
            }, 5000);
        } else if (typeof Toast !== 'undefined') {
            Toast.show('Task removed');
        }
    },

    _daysBetween(dateStrA, dateStrB) {
        if (!dateStrA || !dateStrB) return 0;
        const [y1, m1, d1] = dateStrA.split('-').map(Number);
        const [y2, m2, d2] = dateStrB.split('-').map(Number);
        const a = new Date(y1, m1 - 1, d1, 12, 0, 0);
        const b = new Date(y2, m2 - 1, d2, 12, 0, 0);
        return Math.round((b - a) / 86400000);
    },

    _shouldSummonRepeat(repeat, doneDate, today) {
        const diff = this._daysBetween(doneDate, today);
        if (diff <= 0) return false;
        if (repeat === 'daily') return true;
        if (repeat === '2days') return diff >= 2;
        if (repeat === 'weekly') return diff >= 7;
        if (repeat === 'weekdays') {
            const [y, m, d] = today.split('-').map(Number);
            const dow = new Date(y, m - 1, d, 12, 0, 0).getDay();
            return dow !== 0 && dow !== 6;
        }
        if (repeat?.startsWith('custom:')) {
            const interval = Math.max(1, parseInt(repeat.split(':')[1], 10) || 1);
            return diff >= interval;
        }
        return true;
    },

    summonRepeats() {
        const today = Utils.today();

        (State.data.tasks || [])
            .filter(t => t.repeat && t.repeat !== 'none' && !t.repeatGroupId)
            .forEach(t => { t.repeatGroupId = Utils.generateId('rg'); });

        const allGroupIds = [...new Set(
            (State.data.tasks || [])
                .filter(t => t.repeat && t.repeat !== 'none' && t.repeatGroupId)
                .map(t => t.repeatGroupId)
        )];

        allGroupIds.forEach(gid => {
            const items  = State.data.tasks.filter(t => t.repeatGroupId === gid && t.repeat && t.repeat !== 'none');
            const active = items.filter(t => !t.completed);

            if (active.length > 0) {
                if (active[0].date && active[0].date < today) active[0].date = today;
                active.slice(1).forEach(extra => {
                    State.data.tasks = State.data.tasks.filter(t => t.id !== extra.id);
                });
            } else {
                const completed = items
                    .filter(t => t.completed && t.completedAt)
                    .sort((a, b) => b.completedAt - a.completedAt);

                if (completed.length > 0) {
                    const last = completed[0];
                    const doneDate = Utils.formatDate(new Date(last.completedAt));

                    if (this._shouldSummonRepeat(last.repeat, doneDate, today) && !State.data.tasks.some(t =>
                        t.repeatGroupId === gid && t.date === today && !t.completed
                    )) {
                        State.data.tasks.unshift({
                            ...last,
                            id: Utils.generateId('task'),
                            date: today,
                            completed: false,
                            completedAt: null,
                            createdAt: Date.now(),
                            subtasks: last.subtasks ? last.subtasks.map(s => ({ ...s, done: false })) : []
                        });
                    }
                }
            }
        });

        Storage.save();
    },

    _bindEvents() {
        if (this._delegated) return;
        this._delegated = true;

        document.addEventListener('click', (e) => {
            const el = e.target.closest('[data-action]');
            if (!el) return;

            switch (el.dataset.action) {
                case 'toggle-task':
                    Tasks.toggle(el.dataset.taskId);
                    break;
                case 'expand-task':
                    Tasks.toggleExpand(e, el.dataset.taskId);
                    break;
                case 'edit-task':
                    Tasks.openEdit(el.dataset.taskId);
                    break;
                case 'delete-task':
                    Tasks.remove(el.dataset.taskId);
                    break;
                case 'toggle-subtask':
                    Tasks.toggleSubtask(el.dataset.taskId, parseInt(el.dataset.subIdx, 10));
                    break;
                case 'set-list':
                    if (e.target.closest('[data-action="delete-list"]')) return;
                    Tasks.setList(el.dataset.list);
                    break;
                case 'delete-list':
                    e.stopPropagation();
                    Tasks.deleteList(el.dataset.list);
                    break;
                case 'set-filter':
                    Tasks.setFilter(el.dataset.filter);
                    break;
                case 'set-repeat':
                    Tasks.setRepeat(el.dataset.repeat);
                    break;
                case 'remove-subtask':
                    Tasks.removeTempSubtask(parseInt(el.dataset.idx, 10));
                    break;
            }
        });

        document.addEventListener('submit', (e) => {
            if (e.target.id === 'taskQuickAddForm') {
                e.preventDefault();
                const input = document.getElementById('taskQuickAddInput');
                Tasks.quickAdd(input?.value || '');
            }
        });

        document.addEventListener('keydown', (e) => {
            const tag = e.target?.tagName;
            const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable;
            if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

            // Keyboard Enter/Space on Home preview task row
            if ((e.key === 'Enter' || e.key === ' ') && e.target?.matches('.task-item.is-preview .task-content')) {
                e.preventDefault();
                Tasks.toggleExpand(e, e.target.dataset.taskId);
                return;
            }

            if (e.key.toLowerCase() !== 'n') return;
            if (document.querySelector('.modal.on, #fullscreenPomo.on, #commandGlass.on')) return;

            e.preventDefault();
            if (State.currentPage !== 'tasks' && typeof Nav !== 'undefined') {
                Nav.go('tasks');
            }
            requestAnimationFrame(() => {
                const input = document.getElementById('taskQuickAddInput');
                if (input) {
                    input.focus({ preventScroll: false });
                } else {
                    Tasks.openAddModal();
                }
            });
        });
    }
};

Tasks._bindEvents();
