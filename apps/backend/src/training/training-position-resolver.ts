export const ALL_POSITION_CODE = 'ALL';
const STORE_MANAGER_JOB_ROLE = 'store-manager';
const STORE_MANAGER_PARTNER_POSITION_CODE = 'STORE_MANAGER_PARTNER';
const SHARED_BRANCH_POSITION_CODES = new Set([
  'FRONT_OF_HOUSE',
  'KITCHEN',
  // Support existing position trees until their migration is applied.
  'FOH',
  'BOH',
]);

export type TrainingPositionResolverPositionRow = {
  code: string;
  parentCode: string | null;
};

export type TrainingJobRolePositionRow = {
  jobRole: string;
  positionCode: string;
  includeDescendants: boolean;
  grantsAllPositions: boolean;
};

export type TrainingPositionResolveWarning = {
  jobRole: string;
  reason: 'JOB_ROLE_MAPPING_NOT_FOUND' | 'TRAINING_POSITION_NOT_FOUND';
};

export type TrainingPositionResolveResult = {
  positionCodes: string[];
  warnings: TrainingPositionResolveWarning[];
};

export function getRoleValues(jobRole: string | null): string[] {
  return `${jobRole || ''}`
    .split(',')
    .map((role) => role.trim())
    .filter(Boolean);
}

export function resolveTrainingPositionCodes(
  jobRole: string | null,
  positions: TrainingPositionResolverPositionRow[],
  mappings: TrainingJobRolePositionRow[],
): TrainingPositionResolveResult {
  const roleValues = getRoleValues(jobRole);
  const mappingByRole = new Map(
    mappings.map((mapping) => [mapping.jobRole, mapping]),
  );
  const positionByCode = new Map(
    positions.map((position) => [position.code, position]),
  );
  const resultCodes = new Set<string>();
  const warnings: TrainingPositionResolveWarning[] = [];

  for (const roleValue of roleValues) {
    const normalizedRole = roleValue.toLowerCase();
    const mapping =
      mappingByRole.get(roleValue) ?? mappingByRole.get(normalizedRole);

    if (!mapping) {
      const directPosition = positionByCode.get(roleValue.toUpperCase());

      if (directPosition) {
        addCodes(
          resultCodes,
          getPositionScopeCodes(directPosition, positions, {
            positionCode: directPosition.code,
            // A position selected directly is still a node in the organisation
            // tree. Managers and assistants therefore inherit the materials of
            // every position beneath them.
            includeDescendants: true,
          }),
        );
        continue;
      }

      warnings.push({
        jobRole: roleValue,
        reason: 'JOB_ROLE_MAPPING_NOT_FOUND',
      });
      continue;
    }

    if (mapping.grantsAllPositions) {
      const excludedPositionCodes =
        normalizedRole === STORE_MANAGER_JOB_ROLE
          ? new Set([STORE_MANAGER_PARTNER_POSITION_CODE])
          : new Set<string>();

      addCodes(
        resultCodes,
        positions
          .filter((position) => !excludedPositionCodes.has(position.code))
          .map((position) => position.code),
      );
      continue;
    }

    const anchor = positionByCode.get(mapping.positionCode);
    if (!anchor) {
      warnings.push({
        jobRole: roleValue,
        reason: 'TRAINING_POSITION_NOT_FOUND',
      });
      continue;
    }

    addCodes(resultCodes, getPositionScopeCodes(anchor, positions, mapping));
  }

  resultCodes.add(ALL_POSITION_CODE);

  return {
    positionCodes: [...resultCodes],
    warnings,
  };
}

export type TrainingMaterialRecipient = {
  id: number;
  jobRole: string | null;
  preferredLanguage: string | null;
};

/**
 * Returns the users who should be notified about a material on `positionCode`,
 * i.e. those whose job role resolves to a position scope that includes it. This
 * reuses {@link resolveTrainingPositionCodes} so notification targeting always
 * matches what each user actually sees in their training plan.
 */
export function resolveTrainingMaterialRecipients<
  T extends TrainingMaterialRecipient,
>(
  positionCode: string | readonly string[],
  positions: TrainingPositionResolverPositionRow[],
  mappings: TrainingJobRolePositionRow[],
  users: T[],
): T[] {
  const targetCodes =
    typeof positionCode === 'string' ? [positionCode] : positionCode;

  return users.filter((user) => {
    const { positionCodes } = resolveTrainingPositionCodes(
      user.jobRole,
      positions,
      mappings,
    );

    return targetCodes.some((code) => positionCodes.includes(code));
  });
}

function getPositionScopeCodes(
  anchor: TrainingPositionResolverPositionRow,
  positions: TrainingPositionResolverPositionRow[],
  mapping: Pick<
    TrainingJobRolePositionRow,
    'positionCode' | 'includeDescendants'
  >,
): string[] {
  const codes = [anchor.code];

  if (mapping.includeDescendants) {
    codes.push(...getDescendantCodes(mapping.positionCode, positions));
  }

  codes.push(...getSharedBranchAncestorCodes(anchor, positions));

  return codes;
}

function getSharedBranchAncestorCodes(
  anchor: TrainingPositionResolverPositionRow,
  positions: TrainingPositionResolverPositionRow[],
): string[] {
  const positionByCode = new Map(
    positions.map((position) => [position.code, position]),
  );
  const codes: string[] = [];
  const visited = new Set<string>([anchor.code]);
  let parentCode = anchor.parentCode;

  while (parentCode && !visited.has(parentCode)) {
    const parent = positionByCode.get(parentCode);

    if (!parent) {
      break;
    }

    if (SHARED_BRANCH_POSITION_CODES.has(parent.code)) {
      codes.push(parent.code);
    }

    visited.add(parent.code);
    parentCode = parent.parentCode;
  }

  return codes;
}

function getDescendantCodes(
  parentCode: string,
  positions: TrainingPositionResolverPositionRow[],
): string[] {
  const codes: string[] = [];
  const queue = [parentCode];
  const visited = new Set<string>([parentCode]);

  while (queue.length > 0) {
    const currentParentCode = queue.shift();
    const children = positions.filter(
      (position) => position.parentCode === currentParentCode,
    );

    for (const child of children) {
      if (visited.has(child.code)) {
        continue;
      }

      codes.push(child.code);
      queue.push(child.code);
      visited.add(child.code);
    }
  }

  return codes;
}

function addCodes(target: Set<string>, codes: string[]): void {
  for (const code of codes) {
    target.add(code);
  }
}
