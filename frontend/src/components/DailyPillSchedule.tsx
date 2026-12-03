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
    <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 overflow-hidden flex flex-col">
      <div className={`px-4 py-3.5 flex items-center justify-between ${headerBg}`}>
        <div className="flex items-center gap-2.5 font-extrabold text-lg">
          {icon}
          <span>{title}</span>
        </div>
        <span className="text-sm font-bold">{timeHint}</span>
      </div>

      <div className="p-4 space-y-3 flex-1">
        {items.length === 0 ? (
          <p className="text-base text-slate-500 italic py-5 text-center">
            No tablets at this time
          </p>
        ) : (
          items.map((item, idx) => (
            <div
              key={`${item.brand_name}-${idx}`}
              className="bg-white border-2 border-slate-200 rounded-xl p-4 shadow-xs space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-extrabold text-lg text-slate-950">
                  {item.brand_name}
                </div>
                <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 shrink-0">
                  {item.dosage_form}
                </span>
              </div>
              <div className="text-sm font-semibold text-slate-700">{item.generic_salts}</div>
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-sm font-extrabold px-3 py-1.5 rounded-lg ${
                    item.food_timing === "empty_stomach"
                      ? "bg-amber-100 text-amber-950 border border-amber-300"
                      : item.food_timing === "before_food"
                      ? "bg-sky-100 text-sky-950 border border-sky-300"
                      : item.food_timing === "after_food"
                      ? "bg-emerald-100 text-emerald-950 border border-emerald-300"
                      : "bg-slate-100 text-slate-900 border border-slate-300"
                  }`}
                >
                  <Utensils className="h-4 w-4 shrink-0" />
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
      <div>
        <h3 className="text-2xl font-extrabold text-slate-950 flex items-center gap-2.5">
          <Clock className="h-6 w-6 text-teal-700" />
          Your Daily Pill Chart
        </h3>
        <p className="text-base text-slate-700 mt-1">
          Simple Morning, Afternoon &amp; Night chart showing whether to take each tablet before or
          after food.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SlotColumn
          title="Morning"
          timeHint="7 AM – 10 AM"
          icon={<Sun className="h-6 w-6" />}
          headerBg="bg-amber-100 text-amber-950"
          items={schedule.morning}
        />
        <SlotColumn
          title="Afternoon"
          timeHint="1 PM – 3 PM"
          icon={<Sunset className="h-6 w-6" />}
          headerBg="bg-sky-100 text-sky-950"
          items={schedule.afternoon}
        />
        <SlotColumn
          title="Night"
          timeHint="8 PM – 10 PM"
          icon={<Moon className="h-6 w-6" />}
          headerBg="bg-indigo-100 text-indigo-950"
          items={schedule.night}
        />
      </div>
    </section>
  );
}
