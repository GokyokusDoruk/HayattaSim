// Sunucunun uygulamaya yolladığı anlık bildirimler (architecture §8). API, worker ve uygulama ortak.

/** Task bitti: uygulama slotu yeniler ve kısa bir bildirim kartı gösterir. */
export const TASK_FINISHED = "task.finished";

export interface TaskFinishedEvent {
  runId: string;
  status: "SUCCEEDED" | "FAILED";
  /** Grup adları doldurulmuş başlık. */
  title: { tr: string; en: string };
}
