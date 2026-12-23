'use client';

import { Button } from '@/app/_components/ui/button';
import { Form } from '@/app/_components/ui/form';
import {
  type GeneralSettingsSchema,
  generalSettingsSchema,
} from '@/lib/validators/settings';

import { zodResolver } from '@hookform/resolvers/zod';
import { Loading03Icon } from 'hugeicons-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

function GeneralSettings() {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<GeneralSettingsSchema>({
    resolver: zodResolver(generalSettingsSchema),
    defaultValues: {
      website: '',
    },
  });

  // Add the server side action to update your general settings
  const onSubmit = (data: GeneralSettingsSchema) => {
    console.log(data);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="mb-6 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="mb-1 font-semibold text-2xl">General Settings</h2>
            <p className="font-medium text-muted-foreground text-sm">
              Update your general settings
            </p>
          </div>
          <Button
            variant="default"
            type="submit"
            disabled={!form.formState.isDirty || isSubmitting}
            className="w-full sm:w-auto"
          >
            {isSubmitting ? (
              <>
                <Loading03Icon className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              'Save Changes'
            )}
          </Button>
        </div>

        <div className="space-y-6">
          <p className="mt-4 text-center text-md text-muted-foreground">
            Add you website related settings here
          </p>
          {/* <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <FormLabel className="w-full font-medium sm:w-1/2">
              Your Website
              <p className="mt-1 font-normal text-muted-foreground text-xs">
                Starting with http:// or https://
              </p>
            </FormLabel>
            <FormField
              control={form.control}
              name="website"
              render={({ field }) => (
                <FormItem className="w-full sm:w-1/2">
                  <FormControl>
                    <Input
                      type="url"
                      placeholder="https://example.com"
                      className="h-10 w-full"
                      disabled={form.formState.isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div> */}
        </div>
      </form>
    </Form>
  );
}

export default GeneralSettings;
