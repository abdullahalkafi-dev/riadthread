import { Field } from './fields';

interface Props {
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  showLabel?: boolean;
  className?: string;
}

/** Optional on every form: the city lets us quote delivery sooner. */
export function CityField({ showLabel = true, ...props }: Props) {
  return (
    <Field
      label="City (optional)"
      placeholder={showLabel ? 'Birmingham' : 'City (optional)'}
      autoComplete="address-level2"
      hint="Adding your city helps us send your quotation faster."
      showLabel={showLabel}
      {...props}
    />
  );
}
