import { TasksScreen } from "@/screens/tasks-screen";

/**
 * Ana ekran: yalnızca işler (yaşam şeridi, puanlar, task slotları). Başka her şey bu ekrandan
 * açılır: sol üstte profil, ortada gazete (olaylar ve görevler), sağ üstte mesajlar, puan
 * adlarına basınca yetenek ağacı (Doruk, 2026-11-04).
 */
export default function Home() {
  return <TasksScreen />;
}
