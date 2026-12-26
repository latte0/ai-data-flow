'use client';

import { Boxes, JapaneseYen, Users } from 'lucide-react';
import {
  RESOURCE_FIELDS,
  RESOURCE_STATES,
  type CharterDetails,
  type CharterDetailsPatch,
} from '@/lib/charter-details';
import { AutosaveText } from './autosave-text';

const ICONS = { people: Users, assets: Boxes, money: JapaneseYen } as const;

const STATE_STYLE = {
  asis: { head: 'bg-gray-100 text-gray-700', cell: '' },
  tobe: { head: 'bg-blue-50 text-blue-700', cell: '' },
  gap: { head: 'bg-amber-50 text-amber-700', cell: 'bg-amber-50/40' },
} as const;

const GRID = 'lg:grid lg:grid-cols-[11.5rem_repeat(3,minmax(0,1fr))]';

/** 会社としての 人・もの・金 × ASIS / TOBE / GAP の9マス。狭い画面では人・もの・金ごとに縦に並べる。 */
export function ResourceGrid({
  value,
  onSave,
}: {
  value: CharterDetails['resources'];
  /** key は保存の順番待ちに使う、マスごとの名前 */
  onSave: (key: string, patch: CharterDetailsPatch) => void;
}) {
  return (
    <div className="space-y-4 lg:space-y-0 lg:overflow-hidden lg:rounded-md lg:border lg:border-gray-200">
      <div className={`hidden ${GRID}`} aria-hidden="true">
        <span className="bg-gray-50" />
        {RESOURCE_STATES.map((state) => (
          <span
            key={state.key}
            className={`border-l border-gray-200 px-3 py-2 text-xs font-bold ${STATE_STYLE[state.key].head}`}
          >
            {state.label}
            <span className="ml-1.5 font-normal">{state.hint}</span>
          </span>
        ))}
      </div>
      {RESOURCE_FIELDS.map((resource) => {
        const Icon = ICONS[resource.key];
        return (
          <div
            key={resource.key}
            role="group"
            aria-label={resource.label}
            className={`overflow-hidden rounded-md border border-gray-200 lg:rounded-none lg:border-0 lg:border-t ${GRID}`}
          >
            <div className="flex items-baseline gap-2 bg-gray-50 px-3 py-2 lg:flex-col lg:gap-1 lg:py-3">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#050f3e]">
                <Icon className="h-4 w-4 self-center text-primary" />
                {resource.label}
              </span>
              <span className="text-xs text-gray-500">{resource.hint}</span>
            </div>
            {RESOURCE_STATES.map((state) => (
              <div
                key={state.key}
                className={`border-t border-gray-200 p-2 lg:border-l lg:border-t-0 ${STATE_STYLE[state.key].cell}`}
              >
                <span
                  aria-hidden="true"
                  className={`mb-1.5 inline-block rounded px-1.5 py-0.5 text-xs font-bold lg:hidden ${STATE_STYLE[state.key].head}`}
                >
                  {state.label}
                  <span className="ml-1.5 font-normal">{state.hint}</span>
                </span>
                <AutosaveText
                  label={`${resource.label}の${state.label}`}
                  value={value[resource.key][state.key]}
                  placeholder={resource.examples[state.key]}
                  rows={2}
                  onSave={(text) =>
                    onSave(`resources:${resource.key}:${state.key}`, {
                      resources: { [resource.key]: { [state.key]: text } },
                    })
                  }
                />
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
