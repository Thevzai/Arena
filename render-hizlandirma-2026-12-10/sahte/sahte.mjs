// on-kontrol testi için sahte HyperFrames başlatıcısı. FAKE_MODE ile davranır.
const a = process.argv.slice(2);
const cmd = a[2];
const mod = process.env.FAKE_MODE;
const ok = JSON.stringify({ lint: { errorCount: 0, warningCount: 0, findings: [] }, _meta: { version: "0.9.104" } });
if (mod === "cop") { console.log("merhaba"); process.exit(0); }
if (mod === "uyku") { setTimeout(() => {}, 30000); }
else if (cmd === "check") { console.log(ok); process.exit(0); }
else if (cmd === "snapshot") { process.exit(mod === "snap-hata" ? 1 : 0); }
