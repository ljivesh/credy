'use client';

import { User, Users } from 'lucide-react';
import { useFormContext } from 'react-hook-form';
import {
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/app/_components/ui/form';
import type { ClientFormValues } from '@/lib/store/scenario-store';
import { ChoiceCards } from '../choice-cards';
import { CounterField } from '../counter-field';

export function ApplicantsStep() {
  const { control } = useFormContext<ClientFormValues>();

  return (
    <div className="space-y-6">
      <FormField
        control={control}
        name="applicantType"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Applicant type</FormLabel>
            <ChoiceCards
              label="Applicant type"
              value={field.value}
              onChange={field.onChange}
              choices={[
                {
                  value: 'single',
                  label: 'Single',
                  description: 'One applicant',
                  icon: User,
                },
                {
                  value: 'couple',
                  label: 'Couple',
                  description: 'Two applicants',
                  icon: Users,
                },
              ]}
            />
            <FormMessage />
          </FormItem>
        )}
      />
      <CounterField
        control={control}
        name="dependants"
        label="Number of dependants"
        min={0}
        max={20}
      />
    </div>
  );
}
