import React from 'react';
import { UserCheck, ShieldCheck, FileText } from 'lucide-react';

export type SettingsTabId = 'general' | 'security';

interface SettingsSidebarProps {
  activeTab: SettingsTabId;
  onSelectTab: (tab: SettingsTabId) => void;
}

export default function SettingsSidebar({ activeTab, onSelectTab }: SettingsSidebarProps) {
  const tabs = [
    {
      id: 'general' as SettingsTabId,
      label: 'Tài khoản LCID',
      icon: UserCheck,
    },
    {
      id: 'security' as SettingsTabId,
      label: 'Bảo mật & Thiết bị',
      icon: ShieldCheck,
    },
  ];

  return (
    <aside className="w-full md:w-64 flex flex-row md:flex-col gap-1.5 p-2 bg-white/80 border border-slate-200/80 rounded-2xl shadow-sm backdrop-blur-md overflow-x-auto scrollbar-none flex-shrink-0">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            data-track={`settings_tab_${tab.id}`}
            data-track-category="settings"
            data-track-label={tab.label}
            onClick={() => onSelectTab(tab.id)}
            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all text-left whitespace-nowrap cursor-pointer ${
              isActive
                ? 'bg-sky-600 text-white shadow-md shadow-sky-600/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
            }`}
          >
            <Icon size={18} className={isActive ? 'text-white' : 'text-sky-600'} />
            <span>{tab.label}</span>
          </button>
        );
      })}

      <div className="hidden md:block my-2 border-t border-slate-100" />

      <a
        href="/privacy/"
        className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 transition-all whitespace-nowrap"
      >
        <FileText size={18} className="text-slate-400" />
        <span>Chính sách</span>
      </a>
    </aside>
  );
}
