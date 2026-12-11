# База знаний ошибок, граблей и неудачных экспериментов (FAILURE LOG)
> **Назначение файла**: Полный реестр всех ошибочных решений, тупиковых гипотез и проверенных антипаттернов.
> **Правило разработчика**: ПЕРЕД любым изменением пинов, регистров или архитектуры ОБЯЗАТЕЛЬНО свериться с этим файлом!

---


---

### [Инцидент 2026-11-25 21:46:12] Выездное обновление роутера (salomanov/router_update): 5 инцидентов автоустановщика
- **Симптом и ущерб**: 1) Instagram HTTP 000 (S99usque: not found); 2) Instagram HTTP 000 после установки usque (правила REDSOCKS_TG не применились); 3) Ложные HTTP 000 на YouTube и ChatGPT в самопроверке curl; 4) Падение GRouter Панели (ModuleNotFoundError: subprocess и libpython3.14.so.1.0 not found); 5) Ошибка PHP 8 в nfqws2-ui (inet_pton: Argument #1 must not contain any null bytes).
- **Причина (Root Cause)**: 1) 10_proxy_stack.sh не устанавливал бинарник usque и S99usque; 2) Прямой вызов 010-proxy.sh и 020-block-quic.sh без env-переменных table=nat / table=filter приводил к мгновенному выходу по NDM guard; 3) curl без -4 уходил в IPv6 AAAA YouTube, а без -I качал 500 КБ HTML ChatGPT до таймаута 8с; 4) В 07_dashboard.sh стоял python3-light, а установка python3 (3.14) поверх старого Entware (3.13) вызвала рассинхрон ABI с python3-base и libpython3; 5) После обрыва питания в файле /opt/etc/nfqws2/lists/* (auto.list) остались нулевые байты \x00.
- **Решение и правило**: 1) В 10_proxy_stack.sh добавлена автоустановка bin/usque-mipsel.gz + register -a + S99usque; 2) Вызовы NDM-хуков исправлены на table=nat / table=filter type=iptables; 3) Самопроверка в install.sh переведена на curl -4 -I --max-time 10; 4) В 07_dashboard.sh добавлена установка полного python3 и точечный opkg upgrade libpython3 python3-base python3-light python3-codecs python3-email python3-logging python3-urllib python3-openssl; 5) В 03_nfqws2.sh добавлена санация \x00 (tr -d '\0') для /opt/etc/nfqws2/lists/* и сброс кэша nfqws-ui.

---

### [Инцидент 2026-12-08 00:51:51] Бесконечная петля sing-box :10080 (53% CPU, 6138 соединений) от TCP-проверок watchdog
- **Симптом и ущерб**: На домашнем роутере load average держался 3.5-5.8, sing-box потреблял 52.8% CPU, в nf_conntrack накапливалось 6138 соединений 127.0.0.1->127.0.0.1:10080.
- **Причина (Root Cause)**: При переходе с redsocks на sing-box (25.11) в router_watchdog.lua добавили TCP-проверку 127.0.0.1:10080, а в /opt/etc/sing-box/config.json осталось правило ip_is_private:true->direct без запрета на порт 10080. Прямой TCP-коннект на redirect-инбаунд возвращал SO_ORIGINAL_DST=127.0.0.1:10080 и запускал бесконечное самоподключение sing-box.
- **Решение и правило**: В начало route.rules /opt/etc/sing-box/config.json добавлено правило {ip_is_private: true, port: [10080], action: reject}. CPU sing-box упал с 52.8% до 0.0%, idle вырос с 33.3% до 89.3%. Железное правило: любой redirect-инбаунд sing-box обязан реджектить собственный порт на приватных IP, а высокий loadavg (>2.0) всегда расследовать через top и nf_conntrack.

---

### [Инцидент 2026-12-10 12:00:17] Пропущено падение S99usque на роутере Кости: не перезапущен монитор после сбоя libc и неполная проверка 09.12
- **Симптом и ущерб**: 10.12 обнаружено, что Instagram и Gemini на роутере Кости (178.140.8.56) отдавали HTTP 000 из-за остановленного S99usque, хотя 06.12 и 09.12 роутер считался исправным.
- **Причина (Root Cause)**: 1) 06.12 после атомарной замены битых libm/libc не был перезапущен S99usque и его фоновый монитор (сломавшийся 05.12 из-за SIGSEGV); когда старый процесс usque позже упал, мёртвый монитор его не поднял. 2) 09.12 при плановом аудите на роутере Кости проверялись только uptime/free/opkg без прогона всех /opt/etc/init.d/S* и пробы usque :8480.
- **Решение и правило**: Выполнен чистый перезапуск S99usque (PID 13663 + монитор PID 13671) и S96ttyd; Instagram 3/3 HTTP 200 (0.48-0.55с), usque 753 КБ/с. Железное правило: после восстановления системных библиотек перезапускать фоновые мониторы (S99usque), а в любой аудит роутера обязательно включать статусы всех /opt/etc/init.d/S* и живую пробу usque :8480 + Instagram.

---

### [Инцидент 2026-12-11 11:37:01] Повторный отвал Instagram на роутере Кости (178.140.8.56): UDP MASQUE crash-loop, NDM 0xcffd0218 в 010-proxy.sh и хвосты битой флешки General UDisk
- **Симптом и ущерб**: 11.12 с 02:09 S99usque зациклился в перезапусках каждую минуту, пропала NAT-цепочка REDSOCKS_TG (META_NETS References: 0) после продления DHCP-аренды (NDM 0xcffd0218), cron падал с SIGSEGV каждую минуту, а при рестарте S90router-api упал с bad marshal data и SIGSEGV
- **Причина (Root Cause)**: 1) S99usque работал в старом режиме UDP MASQUE с фиксированным SNI без failover; 2) 010-proxy.sh не задавал PATH, не отсекал ip6tables и не использовал iptables -w, из-за чего падал в NDM при каждом продлении DHCP (раз в 30 мин) и сносил REDSOCKS_TG; 3) После восстановления 5 .so 06.12 не были перезапущены долгоживущие процессы со старой (deleted) libc в RAM (cron, crond, router_api, sing-box, S99ai-ipset), а на деградирующей USB-флешке General UDisk остались ещё 13 битых .pyc и 3 битых .so Python (_hashlib, _ssl, unicodedata)
- **Решение и правило**: 1) S99usque переведён на --http2 + Neutral SNI failover pool + ротацию лога; 2) 010-proxy.sh укреплён (PATH, ip6tables guard, iptables -w, exit 0); 3) Перезапущены все процессы со старой libc (кроме dropbear), восстановлены 13 битых .pyc и 3 .so Python с домашнего роутера. Коренная аппаратная причина — деградирующая флешка General UDisk, требуется физическая замена USB-носителя
