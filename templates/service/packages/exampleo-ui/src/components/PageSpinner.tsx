import { Centered, Spinner } from "@kosmeo-ui/react";

export const PageSpinner = ({ label }: { label?: string }) => (
  <Centered>
    <Spinner size="lg" />
    {label && <p>{label}</p>}
  </Centered>
);
