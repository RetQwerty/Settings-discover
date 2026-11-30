import { Component } from "@alexgyver/component";
import { lang } from "./lang";

export default class Device {
    timer = null;
    hold_trsh = 1000;
    ip = null;
    mac = '';

    constructor(parent, mac, name, ip, autoOpen = false) {
        Component.make('div', {
            context: this,
            var: 'root',
            class: 'device inactive',
            parent: parent,
            children: [
                {
                    tag: 'div',
                    children: [
                        {
                            tag: 'span',
                            var: 'name',
                            class: 'name',
                        },
                        {
                            tag: 'span',
                            var: 'ipmac',
                            class: 'ipmac',
                        },
                    ]
                },
                {
                    tag: 'div',
                    class: 'right',
                    children: [
                        {
                            tag: 'label',
                            class: 'auto-open',
                            events: {
                                click: (e) => e.stopPropagation(),
                                contextmenu: (e) => e.stopPropagation(),
                            },
                            children: [
                                {
                                    tag: 'input',
                                    var: 'autoCheck',
                                    type: 'checkbox',
                                    events: {
                                        change: () => {
                                            this.$root.dispatchEvent(new CustomEvent("auto-open-change", {
                                                detail: { mac: this.mac, checked: this.$autoCheck.checked },
                                                bubbles: true,
                                            }));
                                        }
                                    }
                                }
                            ]
                        },
                        {
                            tag: 'div',
                            class: 'icon arrow',
                        },
                    ]
                },
            ],
            events: {
                click: () => {
                    if (this.ip && !this.$root.classList.contains('inactive')) {
                        this.$root.dispatchEvent(new CustomEvent("open-device", {
                            detail: { ip: this.ip, mac: this.mac },
                            bubbles: true,
                        }));
                    }
                },
                contextmenu: (e) => {
                    if (confirm(lang.remove + ' ' + this.$name.textContent + '?')) {
                        this.$root.dispatchEvent(new CustomEvent("remove", {
                            detail: { mac: this.mac },
                            bubbles: true,
                        }));
                        this.$root.remove();
                    }
                    e.preventDefault();
                    e.stopPropagation();
                }
            }
        });

        this.mac = mac;
        this.$autoCheck.checked = autoOpen;
        this.update(name, ip);
    }

    setAutoOpen(state) {
        this.$autoCheck.checked = !!state;
    }

    update(name, ip) {
        this.ip = ip;
        this.$name.textContent = name;
        this.$ipmac.textContent = ip + ' [' + this.mac + ']';
    }
}
