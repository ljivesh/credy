'use client';

import * as RadioGroup from '@radix-ui/react-radio-group';
import type { LucideIcon } from 'lucide-react';
import { Check } from 'lucide-react';

interface Choice<V extends string> {
  value: V;
  label: string;
  description: string;
  icon: LucideIcon;
}

interface ChoiceCardsProps<V extends string> {
  value: V | undefined;
  onChange: (value: V) => void;
  choices: Choice<V>[];
  /** Read out by screen readers as the group's name. */
  label: string;
}

/**
 * Radio buttons drawn as large cards. Radix's radio group gives the keyboard
 * behaviour (arrow keys move between cards) and the right ARIA roles.
 */
export function ChoiceCards<V extends string>({
  value,
  onChange,
  choices,
  label,
}: ChoiceCardsProps<V>) {
  return (
    <RadioGroup.Root
      value={value}
      onValueChange={(next) => onChange(next as V)}
      aria-label={label}
      className="grid grid-cols-2 gap-3"
    >
      {choices.map((choice) => (
        <RadioGroup.Item
          key={choice.value}
          value={choice.value}
          className="group relative flex flex-col items-start gap-3 rounded-xl border bg-card p-4 text-left transition-all hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=checked]:border-primary data-[state=checked]:bg-primary/10"
        >
          <span className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground transition-colors group-data-[state=checked]:bg-primary group-data-[state=checked]:text-primary-foreground">
            <choice.icon className="size-5" />
          </span>
          <span>
            <span className="block font-medium">{choice.label}</span>
            <span className="block text-muted-foreground text-sm">
              {choice.description}
            </span>
          </span>
          <RadioGroup.Indicator className="absolute top-3 right-3 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Check className="size-3" />
          </RadioGroup.Indicator>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
