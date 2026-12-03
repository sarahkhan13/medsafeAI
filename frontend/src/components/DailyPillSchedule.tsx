import { Clock, Moon, Sun, Sunset, Utensils } from "lucide-react";
import type { DailySchedule, ScheduleSlotItem } from "@/lib/types";

interface DailyPillScheduleProps {
  schedule: DailySchedule;
}

function SlotColumn({
  title,
  timeHint,
  icon,
  headerBg,
  items,
}: {
  title: string;
  timeHint: string;
  icon: React.ReactNode;
  headerBg: string;
  items: ScheduleSlotItem[];
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden flex flex-col">
      <div className={`px-4 py-3 flex items-center justify-between ${headerBg}`}>
        <div className="flex items-center gap-2 font-extrabold text-base">
          {icon}
          <span>{title}</span>
        </div>
        <span className="text-xs font-bold opacity-80">{timeHint}</span>
      </div>

      <div className="p-3.5 space-y-2.5 flex-1">
        {items.length === 0 ? (
          <p className="text-sm text-slate-400 italic py-4 text-center">
            No medicines scheduled
          </p>
        ) : (
          items.map((item, idx) => (
            <div
              key={`${item.brand_name}-${idx}`}
              className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-extrabold text-base text-slate-950">
                  {item.brand_name}
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 shrink-0">
                  {item.dosage_form}
                </span>
              </div>
              <div className="text-xs font-medium text-slate-600">{item.generic_salts}</div>
              <div className="pt-1 flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg ${
                    item.food_timing === "empty_stomach"
                      ? "bg-amber-100 text-amber-900"
                      : item.food_timing === "before_food"
                      ? "bg-sky-100 text-sky-900"
                      : item.food_timing === "after_food"
                      ? "bg-emerald-100 text-emerald-900"
                      : "bg-slate-100 text-slate-800"
                  }`}
                >
                  <Utensils className="h-3 w-3" />
                  {item.food_label}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function DailyPillSchedule({ schedule }: DailyPillScheduleProps) {
  return (
    <section className="print-break-avoid bg-white border-2 border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-xl font-extrabold text-slate-950 flex items-center gap-2">
            <Clock className="h-5 w-5 text-teal-700" />
            Elderly-Friendly Daily Pill Schedule
          </h3>
          <p className="text-sm text-slate-600 mt-0.5">
            Clear Morning, Afternoon &amp; Night routine with Before-Food / After-Food guidance.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SlotColumn
          title="Morning"
          timeHint="7 AM – 10 AM"
          icon={<Sun className="h-5 w-5" />}
          headerBg="bg-amber-100 text-amber-950"
          items={schedule.morning}
        />
        <SlotColumn
          title="Afternoon"
          timeHint="1 PM – 3 PM"
          icon={<Sunset className="h-5 w-5" />}
          headerBg="bg-sky-100 text-sky-950"
          items={schedule.afternoon}
        />
        <SlotColumn
          title="Night"
          timeHint="8 PM – 10 PM"
          icon={<Moon className="h-5 w-5" />}
          headerBg="bg-indigo-100 text-indigo-950"
          items={schedule.night}
        />
      </div>
    </section>
  );
}
