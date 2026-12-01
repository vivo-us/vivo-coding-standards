import { Button, Row } from "@kosmeo-ui/react";

interface LoadMoreButtonProps {
  hasMore: boolean;
  isLoading: boolean;
  onClick: () => void;
}

/** The next page of a cursor list, when there is one. */
export const LoadMoreButton = ({
  hasMore,
  isLoading,
  onClick,
}: LoadMoreButtonProps) =>
  hasMore ? (
    <Row justify="center">
      <Button variant="secondary" isLoading={isLoading} onClick={onClick}>
        Load more
      </Button>
    </Row>
  ) : null;
