'use client';

import Link from 'next/link';
import { listPageHref } from '@/lib/pagination';

const INPUT_CLASS =
  'border border-rule bg-paper px-3 py-2 text-[13px] placeholder:text-muted/60 focus:border-ink';

export type FilterField =
  | {
      type: 'text' | 'date';
      name: string;
      label: string;
      placeholder?: string;
    }
  | {
      type: 'select';
      name: string;
      label: string;
      options: readonly { value: string; label: string }[];
    };

/**
 * Form lọc nhiều kiểu field dùng chung. Select tự submit, text/date chờ bấm
 * "Lọc". Giữ nguyên page size khi submit.
 */
export function FilterForm({
  action,
  limit,
  fields,
  values,
}: {
  action: string;
  limit: number;
  fields: readonly FilterField[];
  values: Record<string, string>;
}) {
  const hasActiveFilter = fields.some((field) => {
    const value = values[field.name] ?? '';

    return value !== '' && value !== 'all';
  });

  return (
    <form
      method="get"
      action={action}
      className="mt-5 flex flex-wrap items-end gap-3 border-b border-rule pb-4"
    >
      {fields.map((field) => (
        <label
          key={field.name}
          className={
            field.type === 'text'
              ? 'min-w-[220px] flex-1 text-[13px] text-muted'
              : 'text-[13px] text-muted'
          }
        >
          {field.label}

          {field.type === 'select' ? (
            <select
              name={field.name}
              defaultValue={values[field.name] ?? ''}
              onChange={(event) => event.currentTarget.form?.requestSubmit()}
              className={`mt-1 block ${INPUT_CLASS}`}
            >
              {field.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : (
            <input
              type={field.type}
              name={field.name}
              defaultValue={values[field.name] ?? ''}
              placeholder={
                field.type === 'text' ? field.placeholder : undefined
              }
              className={`mt-1 block w-full ${INPUT_CLASS}`}
            />
          )}
        </label>
      ))}

      <input type="hidden" name="limit" value={limit} />

      <button
        type="submit"
        className="border border-ink bg-ink px-4 py-2 text-[13px] font-semibold text-paper transition-colors hover:bg-accent"
      >
        Lọc
      </button>

      {hasActiveFilter && (
        <Link
          href={listPageHref(action, 1, limit)}
          className="px-1 py-2 text-[13px] text-muted hover:text-accent hover:underline"
        >
          Xoá lọc
        </Link>
      )}
    </form>
  );
}
