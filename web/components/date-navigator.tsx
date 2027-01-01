"use client";

interface DateNavigatorProps {
  date: string;
  status?: string;
  trainingDayType?: string;
  onDateChange: (date: string) => void;
  onCloseDay?: () => void;
  onReopenDay?: () => void;
  onCopyYesterday?: () => void;
  hasMeals: boolean;
}

const DAY_TYPE_LABELS: Record<string, string> = {
  rest: "Rest", easy_run: "Easy Run", hard_run: "Hard Run",
  long_run: "Long Run", gym: "Gym", gym_and_run: "Gym + Run",
  race: "Race", race_eve: "Race Eve",
};

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T12:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00");
  return d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
}

function isToday(dateStr: string): boolean {
  return dateStr === new Date().toISOString().split("T")[0];
}

export function DateNavigator({
  date, status, trainingDayType, onDateChange, onCloseDay, onReopenDay, onCopyYesterday, hasMeals,
}: DateNavigatorProps) {
  const today = isToday(date);
  const isClosed = status === "closed";
  const dayType = trainingDayType ?? "rest";

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 md:flex-col md:items-start">
      <div className="-mx-3 flex items-center">
        <button type="button" onClick={() => onDateChange(addDays(date, -1))} className="flex h-11 w-11 items-center justify-center" aria-label="Previous day">
          <Point back />
        </button>
        <p>
          {formatDate(date)}
          <span className="text-soft">, {(DAY_TYPE_LABELS[dayType] ?? dayType).toLowerCase()}</span>
        </p>
        <button type="button" onClick={() => onDateChange(addDays(date, 1))} className="flex h-11 w-11 items-center justify-center" aria-label="Next day">
          <Point />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-6">
        {!today && (
          <button type="button" onClick={() => onDateChange(new Date().toISOString().split("T")[0])} className="link">
            Back to today
          </button>
        )}
        {isClosed && (
          <span className="flex items-center gap-4">
            <span className="text-soft">Closed</span>
            {onReopenDay && (
              <button type="button" onClick={onReopenDay} className="link">
                Reopen
              </button>
            )}
          </span>
        )}
        {!isClosed && today && !hasMeals && onCopyYesterday && (
          <button type="button" onClick={onCopyYesterday} className="link">
            Copy yesterday
          </button>
        )}
        {!isClosed && today && hasMeals && onCloseDay && (
          <button type="button" onClick={onCloseDay} className="link">
            Close day
          </button>
        )}
      </div>
    </div>
  );
}

function Point({ back = false }: { back?: boolean }) {
  return (
    <svg width="11" height="18" viewBox="0 0 11 18" aria-hidden="true" className={back ? "rotate-180" : ""}>
      <path d="M2 2l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
