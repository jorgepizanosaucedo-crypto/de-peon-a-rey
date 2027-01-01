// Inicio.
plusFromCache();
syncLives();
// ¿se cerró la app a mitad de un nivel? Cuenta como salir: se pierde una vida (solo en este navegador).
const quitRun = S.run && S.run.dev === devId() && Date.now() - S.run.at < 12 * 36e5 ? S.run : null;
if (S.run) {
  S.run = null;
  if (quitRun) spendLife(true);
  else localSave();
}
booted = true;
applyBoardTheme();
applyVista();
document.documentElement.dataset.place = 'inicio';
renderChips();
renderHome();
initAccount();
if (quitRun && S.profile)
  setTimeout(() => {
    if (!session && !hasPlus())
      Mascot.say(karenLine('quitLevel', { n: S.lives }), {
        mood: 'worry',
        emote: 'sweat',
        gap: 0,
        force: Mascot.enabled(),
      }) || toast('Saliste a mitad de un nivel: perdiste una vida.');
  }, 1400);
// enlace de un reto entre amigos (#reto=…)
{
  const R = retoParse(location.hash);
  if (R) {
    const go = () =>
      S.profile && !document.body.classList.contains('gated') ? retoInvite(R) : setTimeout(go, 800);
    setTimeout(go, 900);
  }
}
registerSW();
const prevVisit = S.lastVisit || 0;
if (S.profile) {
  S.lastVisit = Date.now();
  localSave();
}
setTimeout(() => {
  if (
    !S.profile ||
    !S.profile.tutorialDone ||
    S.mascotDay === todayStr() ||
    session ||
    tour ||
    !['home', 'map'].includes(Music.view)
  )
    return;
  if (Mascot.react('greet', { prevVisit })) {
    S.mascotDay = todayStr();
    save();
  }
}, 2600);
console.info('De Peón a Rey ' + APP_VERSION);
