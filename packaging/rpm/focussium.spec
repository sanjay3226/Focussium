Name:           focussium
Version:        4.3.0
Release:        1%{?dist}
Summary:        A quiet workspace for deep work, tasks, and habits
License:        MIT
URL:            https://github.com/sanjay3226/Focussium
BuildArch:      noarch
Requires:       python3, bash

%description
Focussium is an editorial, clutter-free deep work workspace featuring a
drift-compensated Pomodoro timer, tasks with subtasks and recurrence,
daily habits, brain dump notebook, ambient soundscapes, and local analytics.
Runs offline as a desktop app window on Linux (any architecture).

%prep
%build

%install
rm -rf %{buildroot}
install -d %{buildroot}%{_bindir}
install -d %{buildroot}%{_datadir}/focussium/app
install -d %{buildroot}%{_datadir}/applications
install -d %{buildroot}%{_datadir}/icons/hicolor/192x192/apps
install -d %{buildroot}%{_datadir}/icons/hicolor/512x512/apps

cp -a %{_sourcedir}/app/. %{buildroot}%{_datadir}/focussium/app/
install -m 0755 %{_sourcedir}/focussium-launch %{buildroot}%{_bindir}/focussium
install -m 0644 %{_sourcedir}/focussium.desktop %{buildroot}%{_datadir}/applications/focussium.desktop
install -m 0644 %{_sourcedir}/app/icon-192.png %{buildroot}%{_datadir}/icons/hicolor/192x192/apps/focussium.png
install -m 0644 %{_sourcedir}/app/icon-512.png %{buildroot}%{_datadir}/icons/hicolor/512x512/apps/focussium.png

%post
/usr/bin/update-desktop-database %{_datadir}/applications >/dev/null 2>&1 || :
/usr/bin/gtk-update-icon-cache -f -t %{_datadir}/icons/hicolor >/dev/null 2>&1 || :

%postun
/usr/bin/update-desktop-database %{_datadir}/applications >/dev/null 2>&1 || :
/usr/bin/gtk-update-icon-cache -f -t %{_datadir}/icons/hicolor >/dev/null 2>&1 || :

%files
%{_bindir}/focussium
%{_datadir}/focussium
%{_datadir}/applications/focussium.desktop
%{_datadir}/icons/hicolor/192x192/apps/focussium.png
%{_datadir}/icons/hicolor/512x512/apps/focussium.png

%changelog
* Thu Dec 31 2026 sanxd <meowstudy9999@gmail.com> - 4.3.0-1
- Sync RPM spec with Focussium v4.3.0 release and cross-platform desktop builds

* Thu Dec 31 2026 sanxd <meowstudy9999@gmail.com> - 4.0.0-1
- Initial Linux noarch package for Focussium v4.0 editorial redesign
