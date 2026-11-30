import { goalError } from '@/entities/goals';
import { Button } from '@/shared/ui';
export function GoalFailure({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <div className="goals-feedback">
      <p role="alert" className="field__error">
        {goalError(error)}
      </p>
      <Button variant="secondary" onClick={retry}>
        Повторить
      </Button>
    </div>
  );
}
