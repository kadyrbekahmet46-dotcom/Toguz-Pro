# Тоғызқұмалақ — онлайн платформа

Статикалық сайт (тақта, бот, талдау, онлайн лобби) + оны беретін қарапайым
Cloudflare Worker. Ешқандай npm тәуелділігі жоқ: `npm run build` тек файлдарды
`dist/` ішіне көшіреді.

## Іске қосу

```sh
npm run dev      # http://localhost:3000
npm run build    # dist/client (сайт) + dist/study/index.js (Worker)
```
## Не бар

- `index.html`, `a.css`, `b.css`, `c.css` — беттің қаңқасы мен интерфейсі
  (`b.css` — тақтаның ағаш көрінісі, `c.css` — Apple стиліндегі қабық).
- `engine.js` — тоғызқұмалақ қозғалтқышы (еркін модуль, браузерде `window.TZ`).
  Іздеу: iterative deepening, PVS, Zobrist кестесі, quiescence.
-
`app1.js` — ойын, бот деңгейлері (Жылдам / Шебер / Толық күш), талдау,
  үйрету режимі. Бот бөлек Web Worker-де ойлайды.
- `app2.js` — онлайн лобби, турнирлер, профиль және партия тарихы
  (Supabase REST арқылы), кіру.
- `worker/index.js` — `env.ASSETS` арқылы файлдарды беретін Worker.
- `deploy.json` — Freebuff Sites манифесі.
## Тексеру

```sh
node --check app1.js app2.js engine.js
npm test        # қозғалтқыш сынағы: ереже + өзін-өзі ойнау + күш өлшемі
```

## Pixel Agents (пиксель-офистегі агенттер)

[pixel-agents](https://github.com/pixel-agents-hq/pixel-agents) — терминалдағы
AI агенттерін (Claude Code) пиксель-офисте кішкентай кейіпкер ретінде
көрсететін жергілікті бақылаушы. Әр агент — бір кейіпкер: жұмыс істеп жатса,
перне басады; рұқсат күтсе, көпіршік шығарады.

```sh
npm run agents      # = npx -y pixel-agents
# браузерде шыққан сілтемені ашыңыз (әдетте http://localhost:3100)
```

- Терминалда қосылған Claude Code сессиялары кейіпкер болып көрінеді.
- VS Code үшін де кеңейтім бар: `pablodelucca.pixel-agents`.
- Тек өз компьютеріңізде жұмыс істейді; ашық интернетке шығармаңыз (кіру
  қорғанысы жоқ).
- Node.js 20+ және [Claude Code CLI](https://docs.anthropic.com/en/docs/claude-code)
  керек.
