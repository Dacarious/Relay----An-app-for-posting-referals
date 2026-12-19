import { Search } from 'lucide-react';
import { DEPARTMENTS } from '../data/constants';
import type { DepartmentFilter } from '../types/relay';

interface FilterStripProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  activeDept: DepartmentFilter;
  onDeptChange: (dept: DepartmentFilter) => void;
}

const FILTER_OPTIONS: { value: DepartmentFilter; label: string }[] = [
  { value: 'all', label: 'All Drops' },
  ...DEPARTMENTS.map((dept) => ({ value: dept as DepartmentFilter, label: dept })),
];

export function FilterStrip({
  searchQuery,
  onSearchChange,
  activeDept,
  onDeptChange,
}: FilterStripProps) {
  return (
    <section
      aria-label="Filter referral drops"
      className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md"
    >
      <div className="w-full md:w-80">
        <label className="flex flex-col gap-gutter-xs">
          <span className="sr-only font-label text-label-md">
            Search company or role
          </span>
          <div className="relative flex items-center">
            <Search
              className="w-[18px] h-[18px] text-outline absolute left-3 pointer-events-none"
              strokeWidth={2}
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search company, role, or location..."
              className="w-full pl-10 pr-gutter-md py-gutter-sm bg-surface-container-lowest text-on-surface placeholder-outline border border-outline-variant rounded-sm font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </div>
        </label>
      </div>

      <div
        className="flex flex-wrap items-center gap-gutter-sm"
        role="group"
        aria-label="Department filters"
      >
        {FILTER_OPTIONS.map((opt) => {
          const isSelected = activeDept === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onDeptChange(opt.value)}
              className={
                isSelected
                  ? 'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm bg-primary text-on-primary border border-primary transition-colors duration-state-change ease-state-change cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
                  : 'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm bg-surface-container-low text-on-surface-variant border border-outline-variant hover:border-outline hover:text-on-surface transition-colors duration-state-change ease-state-change cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
              }
            >
              <span className="font-label text-label-md">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
