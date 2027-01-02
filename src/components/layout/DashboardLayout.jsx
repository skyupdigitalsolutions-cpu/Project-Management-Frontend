import { useState, useEffect, useCallback } from "react";
import { Outlet, NavLink, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  LayoutDashboard,
  Users,
  FolderKanban,
  CheckSquare,
  Clock,
  Bell,
  LogOut,
  Menu,
  X,
  User,
  UserCheck,
  Video,
  ClipboardList,
  GitBranch,
  PanelLeftClose,
  PanelLeftOpen,
  LayoutTemplate,
  MessageCircle,
  Mail,
} from "lucide-react";
import NotificationBell from "../common/NotificationBell";
import EmailComposer from "../common/EmailComposer";
import api from "../../api/axios";
import { useLiveUpdates } from "../../utils/liveUpdates";

const NAV = {
  admin: [
    { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/admin/users", label: "Users", icon: Users },
    { to: "/admin/projects", label: "Projects", icon: FolderKanban },
    {
      to: "/admin/task-templates",
      label: "Task Templates",
      icon: LayoutTemplate,
    },
    { to: "/admin/tasks", label: "Tasks", icon: CheckSquare },
    { to: "/admin/clients", label: "Clients", icon: Users },
    { to: "/admin/attendance", label: "Attendance", icon: Clock },
    {
      to: "/admin/meetings",
      label: "Meetings",
      icon: Video,
      meetingBadge: true,
    },
    { to: "/admin/mail", label: "Mail", icon: Mail },
    { to: "/admin/notifications", label: "Notifications", icon: Bell },
    { to: "/admin/daily-reports", label: "Daily Reports", icon: ClipboardList },
    { to: "/admin/workflow", label: "Workflow Dashboard", icon: GitBranch },
  ],
  manager: [
    { to: "/manager", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/manager/projects", label: "Projects", icon: FolderKanban },
    { to: "/manager/tasks", label: "Tasks", icon: CheckSquare },
    { to: "/manager/team", label: "My Team", icon: UserCheck },
    { to: "/manager/attendance", label: "Attendance", icon: Clock },
    {
      to: "/manager/meetings",
      label: "Meetings",
      icon: Video,
      meetingBadge: true,
    },
    { to: "/manager/mail", label: "Mail", icon: Mail },
    { to: "/manager/notifications", label: "Notifications", icon: Bell },
    {
      to: "/manager/daily-reports",
      label: "Daily Reports",
      icon: ClipboardList,
    },
  ],
  employee: [
    { to: "/employee", label: "Dashboard", icon: LayoutDashboard, end: true },
    {
      to: "/employee/my-tasks",
      label: "My Tasks",
      icon: CheckSquare,
      taskBadge: true,
    },
    { to: "/employee/projects", label: "Projects", icon: FolderKanban },
    { to: "/employee/attendance", label: "Attendance", icon: Clock },
    {
      to: "/employee/meetings",
      label: "Meetings",
      icon: Video,
      meetingBadge: true,
    },
    { to: "/employee/mail", label: "Mail", icon: Mail },
    {
      to: "/employee/daily-report",
      label: "Daily Report",
      icon: ClipboardList,
    },
    { to: "/employee/team-chat", label: "Team Chat", icon: MessageCircle },
  ],
};

const ROLE_BADGE = {
  admin: "bg-purple-100 text-primary",
  manager: "bg-green-100 text-green-600",
  employee: "bg-yellow-100 text-yellow-600",
};

const SEEN_KEY = "employee_seen_task_ids";
function getSeenIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"));
  } catch {
    return new Set();
  }
}
function saveSeenIds(ids) {
  localStorage.setItem(SEEN_KEY, JSON.stringify([...ids]));
}

const SEEN_MEETINGS_KEY = "seen_meeting_ids";
function getSeenMeetingIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_MEETINGS_KEY) || "[]"));
  } catch {
    return new Set();
  }
}
function saveSeenMeetingIds(ids) {
  localStorage.setItem(SEEN_MEETINGS_KEY, JSON.stringify([...ids]));
}

function meetingIsLive(m) {
  const start = new Date(m.scheduled_at).getTime();
  const end = start + (m.duration_minutes || 0) * 60000;
  const now = Date.now();
  return now >= start && now <= end;
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [newTaskCount, setNewTaskCount] = useState(0);
  const [hasUrgent, setHasUrgent] = useState(false);
  const [newMeetingCount, setNewMeetingCount] = useState(0);
  const [hasLiveMeeting, setHasLiveMeeting] = useState(false);

  const isEmployee = user?.role === "employee";
  const isAdmin = user?.role === "admin";
  const isManager = user?.role === "manager";
  const onTasksPage = location.pathname === "/employee/my-tasks";
  const onMeetingsPage = location.pathname === `/${user?.role}/meetings`;

  const checkNewTasks = useCallback(async () => {
    if (!isEmployee) return;
    try {
      const { data } = await api.get("/tasks");
      const tasks = data.data ?? [];
      const seen = getSeenIds();
      const unseen = tasks.filter((t) => !seen.has(t._id));
      const urgentUnseen = unseen.filter(
        (t) => t.priority === "critical" || t.priority === "high",
      );
      setNewTaskCount(unseen.length);
      setHasUrgent(urgentUnseen.length > 0);
    } catch {}
  }, [isEmployee]);

  useEffect(() => {
    checkNewTasks();
    const interval = setInterval(checkNewTasks, 60_000);
    return () => clearInterval(interval);
  }, [checkNewTasks]);

  useLiveUpdates(["tasks"], checkNewTasks);

  useEffect(() => {
    if (!isEmployee || !onTasksPage) return;
    (async () => {
      try {
        const { data } = await api.get("/tasks");
        const tasks = data.data ?? [];
        const allIds = new Set(tasks.map((t) => t._id));
        saveSeenIds(allIds);
        setNewTaskCount(0);
        setHasUrgent(false);
      } catch {}
    })();
  }, [isEmployee, onTasksPage]);

  const checkNewMeetings = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await api.get("/meetings");
      const meetings = data.data ?? [];
      const seen = getSeenMeetingIds();
      const unseen = meetings.filter((m) => !seen.has(m._id));
      setNewMeetingCount(unseen.length);
      setHasLiveMeeting(unseen.some(meetingIsLive));
    } catch {}
  }, [user]);

  useEffect(() => {
    checkNewMeetings();
    const interval = setInterval(checkNewMeetings, 60_000);
    return () => clearInterval(interval);
  }, [checkNewMeetings]);

  useEffect(() => {
    if (!onMeetingsPage) return;
    (async () => {
      try {
        const { data } = await api.get("/meetings");
        const meetings = data.data ?? [];
        const allIds = new Set(meetings.map((m) => m._id));
        saveSeenMeetingIds(allIds);
        setNewMeetingCount(0);
        setHasLiveMeeting(false);
      } catch {}
    })();
  }, [onMeetingsPage]);

  const navItems = NAV[user?.role] || [];
  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const TaskBadge = () => {
    if (newTaskCount === 0) return null;
    return (
      <span
        className={`ml-auto flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold text-gray-800 shadow-sm ${hasUrgent ? "bg-danger animate-pulse" : "bg-success"}`}
      >
        {newTaskCount}
      </span>
    );
  };

  const MeetingBadge = () => {
    if (newMeetingCount === 0) return null;
    return (
      <span
        className={`ml-auto flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold text-gray-800 shadow-sm ${hasLiveMeeting ? "bg-danger animate-pulse" : "bg-success"}`}
      >
        {newMeetingCount}
      </span>
    );
  };

  // Opens and closes the sidebar on large screens; phones have their own close button
  const collapseButton = (
    <button
      type="button"
      onClick={() => setCollapsed((c) => !c)}
      aria-expanded={!collapsed}
      aria-label={collapsed ? "Open sidebar" : "Close sidebar"}
      title={collapsed ? "Open sidebar" : "Close sidebar"}
      className="hidden lg:block flex-shrink-0 text-neutral hover:text-primary p-1.5 rounded-lg hover:bg-purple-50 transition-colors"
    >
      {collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
    </button>
  );

  const SidebarContent = ({ isCollapsed }) => (
    <div className="flex flex-col h-full font-poppins">
      {/* Logo */}
      <div
        className={`flex items-center border-b border-gray-100 ${isCollapsed ? "p-6 justify-center" : "p-6 pr-4 justify-between gap-3"}`}
      >
        {isCollapsed ? (
          <img
            src="/images/skyup_logo1.svg"
            alt="Logo"
            className="w-15 h-8 object-contain"
          />
        ) : (
          <img
            src="/images/skyup_logo.webp"
            alt="Logo"
            className="h-8 object-contain"
          />
        )}
        {!isCollapsed && collapseButton}
      </div>

      {/* User info */}
      {!isCollapsed && (
        <div className="p-4 border-b border-gray-100">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
              {user?.name?.charAt(0)?.toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-[16px] font-semibold text-gray-800 truncate">
                {user?.name}
              </p>
              <span
                className={`badge text-[16px] mt-0.5 ${ROLE_BADGE[user?.role]}`}
              >
                {user?.role}
              </span>
            </div>
          </div>
        </div>
      )}

      {isCollapsed && (
        <div className="flex flex-col items-center gap-3 py-3 border-b border-gray-100">
          {collapseButton}
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold text-sm">
            {user?.name?.charAt(0)?.toUpperCase()}
          </div>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
        {!isCollapsed && (
          <p className="text-[16px] font-semibold text-gray-400 uppercase tracking-widest px-3 py-2">
            Menu
          </p>
        )}
        {navItems.map(
          ({ to, label, icon: Icon, end, taskBadge, meetingBadge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                isActive ? "nav-link-active" : "nav-link"
              }
              title={isCollapsed ? label : undefined}
            >
              <Icon size={17} className="flex-shrink-0" />
              {!isCollapsed && <span>{label}</span>}
              {!isCollapsed && taskBadge && isEmployee && <TaskBadge />}
              {!isCollapsed && meetingBadge && <MeetingBadge />}
            </NavLink>
          ),
        )}
      </nav>

      {/* Bottom */}
      <div className="p-3 border-t border-gray-100 space-y-0.5">
        <NavLink
          to={`/${user?.role}/profile`}
          onClick={() => setSidebarOpen(false)}
          className={({ isActive }) =>
            isActive ? "nav-link-active" : "nav-link"
          }
          title={isCollapsed ? "Profile" : undefined}
        >
          <User size={17} className="flex-shrink-0" />
          {!isCollapsed && <span>Profile</span>}
        </NavLink>
        <button
          onClick={handleLogout}
          className="nav-link w-full text-danger hover:text-red-700 hover:bg-red-50"
          title={isCollapsed ? "Sign out" : undefined}
        >
          <LogOut size={17} className="flex-shrink-0" />
          {!isCollapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50 font-poppins">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-white border-r border-gray-200 flex-shrink-0 shadow-sm transition-all duration-300 ${collapsed ? "w-16" : "w-60"}`}
      >
        <SidebarContent isCollapsed={collapsed} />
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative flex flex-col w-64 bg-white border-r border-gray-200 z-10 shadow-xl">
            <button
              onClick={() => setSidebarOpen(false)}
              className="absolute top-4 right-4 text-neutral hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100"
            >
              <X size={20} />
            </button>
            <SidebarContent isCollapsed={false} />
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header/Navbar */}
        <header className="h-18 lg:py-3 flex items-center justify-between px-4 lg:px-6 border-b border-gray-200 bg-white flex-shrink-0 shadow-sm">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden text-neutral hover:text-primary p-1.5 rounded-lg hover:bg-purple-50 transition-colors"
            >
              <Menu size={20} />
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3">
            {(isAdmin || isManager) && <EmailComposer />}
            <NotificationBell />
            <div className="h-5 w-px bg-gray-200" />
            <NavLink
              to={`/${user?.role}/profile`}
              className="flex items-center gap-2 px-1.5 sm:px-3 py-1.5 rounded-xl hover:bg-purple-50 transition-colors"
            >
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold text-[16px] shadow-sm">
                {user?.name?.charAt(0)?.toUpperCase()}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-[16px] font-semibold text-gray-700 leading-none">
                  {user?.name}
                </p>
                <p className="text-[16px] text-neutral mt-0.5 capitalize">
                  {user?.role}
                </p>
              </div>
            </NavLink>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}