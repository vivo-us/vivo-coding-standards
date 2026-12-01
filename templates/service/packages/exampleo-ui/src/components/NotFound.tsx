import { EmptyState, Page, SectionHeader } from "@kosmeo-ui/react";
import { Link } from "react-router";

export const NotFound = ({ what = "page" }: { what?: string }) => (
  <Page padded maxWidth="default">
    <SectionHeader title="Not found" as="h1" />
    <EmptyState layout="block">
      There is no such {what}, or you can't see it.{" "}
      <Link to="/">Go to the start</Link>
    </EmptyState>
  </Page>
);
