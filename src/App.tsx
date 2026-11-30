import { useEffect } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { useApp } from "@/store/app";
import { Rail } from "@/components/Rail";
import { InstanceView } from "@/components/InstanceView";
import { SettingsWindow } from "@/components/settings/SettingsWindow";
import { AppUpdateDialog, Splash, Toaster, Welcome } from "@/components/Overlays";

let booting = false;

function useThemeClass() {
  const theme = useApp((s) => s.theme);
  const reduce = useApp((s) => s.reduceMotion);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => document.documentElement.classList.toggle("dark", theme === "dark" || (theme === "auto" && mq.matches));
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
  useEffect(() => { document.documentElement.classList.toggle("reduce-motion", reduce); }, [reduce]);
}

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const s = useApp.getState();
      if (!s.booted || s.update.phase) return;
      if (e.key === ",") { e.preventDefault(); s.settingsOpen ? s.closeSettings() : s.openSettings(); }
      else if (/^[1-9]$/.test(e.key) && !s.settingsOpen) {
        const name = s.order[Number(e.key) - 1];
        if (name) { e.preventDefault(); s.setActive(name); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

export default function App() {
  const booted = useApp((s) => s.booted);
  const active = useApp((s) => s.active);
  const hasInstances = useApp((s) => s.order.length > 0);
  const reduce = useApp((s) => s.reduceMotion);
  const lang = useApp((s) => s.lang);
  const dialog = useApp((s) => s.settingsOpen || Boolean(s.update.phase));
  useThemeClass();
  useShortcuts();

  useEffect(() => {
    if (booting) return;
    booting = true;
    useApp.getState().boot();
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  return (
    <MotionConfig reducedMotion={reduce ? "always" : "user"}>
      <div className="flex h-full min-h-0" inert={dialog || !booted}>
        <Rail />
        <main className="relative min-w-0 flex-1">
          <AnimatePresence mode="wait" initial={false}>
            {booted && (hasInstances && active ? (
              <motion.div
                key={active}
                className="absolute inset-0"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.09 } }}
                transition={{ duration: 0.18 }}
              >
                <InstanceView inst={active} />
              </motion.div>
            ) : (
              <motion.div key="welcome" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Welcome />
              </motion.div>
            ))}
          </AnimatePresence>
        </main>
      </div>
      <SettingsWindow />
      <AppUpdateDialog />
      <Toaster />
      <AnimatePresence>{!booted && <Splash key="splash" />}</AnimatePresence>
    </MotionConfig>
  );
}
