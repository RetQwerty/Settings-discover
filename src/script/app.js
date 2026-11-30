import { Component } from '@alexgyver/component';
import { getIPs, getLocalIP, getMaskList } from './network';
import Device from './device';
import { lang, setLang } from './lang';

export default class App {
    localIP = null;
    devices = {};
    devices_obj = {};
    searching = false;
    autoOpenMac = localStorage.getItem('autoOpenMac') || '';
    autoOpenUsed = false;

    constructor() {
        Component.make('div', {
            context: this,
            parent: document.body,
            var: 'root',
            class: 'main',
            children: [
                {
                    tag: 'div',
                    class: 'header',
                    children: [
                        {
                            tag: 'div',
                            children: [
                                {
                                    tag: 'span',
                                    text: 'Settings',
                                },
                                {
                                    tag: 'span',
                                    class: 'percent',
                                    var: 'percent',
                                },
                            ]
                        },
                        {
                            tag: 'div',
                            class: 'row',
                            children: [
                                {
                                    tag: 'div',
                                    class: 'col',
                                    children: [
                                        {
                                            tag: 'span',
                                            class: 'ip',
                                            var: 'ip_label',
                                            text: 'IP unset',
                                            events: {
                                                click: () => {
                                                    let res = prompt('Local IP', this.localIP);
                                                    if (res) {
                                                        this.localIP = res;
                                                        this.$ip_label.innerText = this.localIP;
                                                        localStorage.setItem('ip', res);
                                                    }
                                                }
                                            }
                                        },
                                        {
                                            tag: 'select',
                                            var: 'subnet',
                                            class: 'subnet',
                                            events: {
                                                change: () => {
                                                    localStorage.setItem('cidr', this.$subnet.value);
                                                }
                                            }
                                        },
                                    ]
                                },
                                {
                                    tag: 'div',
                                    class: 'icon refresh',
                                    events: {
                                        click: () => this.search(),
                                    }
                                },
                            ]
                        },
                    ]
                },
                {
                    tag: 'div',
                    class: 'devices',
                    var: 'devices',
                }
            ]
        });

        this.$frame = document.createElement('iframe');
        this.$frame.className = 'device-frame';
        document.body.appendChild(this.$frame);

        window.closeDeviceFrame = () => {
            if (this.$frame.style.display === 'block') {
                this.$frame.style.display = 'none';
                this.$frame.src = 'about:blank';
                return true;
            }
            return false;
        };

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') window.closeDeviceFrame();
        });

        // Тема от системы (или напрямую от Android)
        const params = new URLSearchParams(window.location.search);
        const applyTheme = (isDark) => {
            document.body.classList = isDark ? 'dark' : 'light';
        };
        window.setSystemTheme = applyTheme;

        const themeParam = params.get('theme');
        if (themeParam === 'dark' || themeParam === 'light') {
            applyTheme(themeParam === 'dark');
        } else {
            applyTheme(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
        }

        if (window.matchMedia) {
            window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', event => {
                applyTheme(event.matches);
            });
        }

        // Открытие устройства во встроенном окне
        this.$root.addEventListener('open-device', (e) => {
            this.openDevice(e.detail.ip);
        });

        // Переключение галочки "Открывать сразу"
        this.$root.addEventListener('auto-open-change', (e) => {
            const { mac, checked } = e.detail;
            if (checked) {
                this.autoOpenMac = mac;
                localStorage.setItem('autoOpenMac', mac);
            } else if (this.autoOpenMac === mac) {
                this.autoOpenMac = '';
                localStorage.removeItem('autoOpenMac');
            }
            for (const [devMac, obj] of Object.entries(this.devices_obj)) {
                obj.setAutoOpen(devMac === this.autoOpenMac);
            }
        });

        // Удаление устройства
        this.$root.addEventListener('remove', (e) => {
            delete this.devices[e.detail.mac];
            delete this.devices_obj[e.detail.mac];
            localStorage.setItem('devices', JSON.stringify(this.devices));
            if (e.detail.mac === this.autoOpenMac) {
                this.autoOpenMac = '';
                localStorage.removeItem('autoOpenMac');
            }
        });

        // Язык
        switch (navigator.language || navigator.userLanguage) {
            case 'ru-RU':
            case 'ru':
                setLang('ru');
                break;
        }

        this.load(params.get('ip'));
    }

    openDevice(ip) {
        if (!ip) return;
        this.$frame.src = `http://${ip}/`;
        this.$frame.style.display = 'block';
    }

    async load(androidIp) {
        setTimeout(() => {
            if (!localStorage.hasOwnProperty('first')) {
                localStorage.setItem('first', 'true');
                alert(lang.help);
            }
        }, 100);

        this.$subnet.innerHTML = getMaskList().map((mask, i) => `<option value="${i}">${mask}</option>`).join('');
        if (localStorage.hasOwnProperty('cidr')) {
            this.$subnet.value = localStorage.getItem('cidr');
        } else {
            this.$subnet.value = '24';
        }

        if (localStorage.hasOwnProperty('ip')) {
            this.localIP = localStorage.getItem('ip');
        } else if (androidIp) {
            this.localIP = androidIp;
        } else {
            this.localIP = await getLocalIP();
        }

        this.$ip_label.innerText = this.localIP ? this.localIP : "IP error";

        let ips = [];
        if (localStorage.hasOwnProperty('devices')) {
            this.devices = JSON.parse(localStorage.getItem('devices'));
        }
        for (const [mac, device] of Object.entries(this.devices)) {
            this.devices_obj[mac] = new Device(
                this.$devices,
                mac,
                device.name,
                device.ip,
                mac === this.autoOpenMac
            );
            ips.push(device.ip);
        }
        discover(ips, (dev) => this.addDevice(dev));
    }

    addDevice(dev) {
        let changed = false;
        if (dev.mac in this.devices) {
            this.devices_obj[dev.mac].$root.classList = 'device';
            let ex = this.devices[dev.mac];
            if (ex.ip != dev.ip || ex.name != dev.name) {
                this.devices_obj[dev.mac].update(dev.name, dev.ip);
                ex.ip = dev.ip;
                ex.name = dev.name;
                changed = true;
            }
        } else {
            if (!dev.mac) {
                alert(lang.update + ' ' + dev.name);
                return;
            }
            this.devices[dev.mac] = { name: dev.name, ip: dev.ip };
            this.devices_obj[dev.mac] = new Device(
                this.$devices,
                dev.mac,
                dev.name,
                dev.ip,
                dev.mac === this.autoOpenMac
            );
            this.devices_obj[dev.mac].$root.classList = 'device';
            changed = true;
        }
        if (changed) localStorage.setItem('devices', JSON.stringify(this.devices));

        if (!this.autoOpenUsed && this.autoOpenMac && dev.mac === this.autoOpenMac) {
            this.autoOpenUsed = true;
            this.openDevice(dev.ip);
        }
    }

    search() {
        if (this.searching) return;
        this.searching = true;
        discover(getIPs(this.localIP, this.$subnet.value),
            (dev) => this.addDevice(dev),
            (perc) => this.$percent.textContent = perc + '%',
            () => {
                this.$percent.textContent = '';
                this.searching = false;
            });
    }
}

async function discover(ips, onDiscover, onProcess, onEnd) {
    const delay = 40;
    const timeout = 2500;

    for (let ip in ips) {
        setTimeout(async () => {
            if (onProcess) onProcess(Math.round(ip / ips.length * 100));
            if (ip == ips.length - 1) if (onEnd) onEnd();

            try {
                const options = { signal: AbortSignal.timeout(timeout) };
                let res = await fetch(`http://${ips[ip]}/settings?action=discover`, options);
                if (res.status === 405) res = await fetch(`http://${ips[ip]}/discover`, options);
                if (res && res.ok) {
                    res = await res.json();
                    res.ip = ips[ip];
                    if (onDiscover && res.type && res.type === 'discover') onDiscover(res);
                }
            } catch { }
        }, delay * ip);
    }
}
