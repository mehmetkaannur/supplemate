// Drug Interaction API Integration
// Uses the live API endpoint to get real-time interaction data

import { Config } from './Config';

export type InteractionSeverity = 'mild' | 'strong' | 'severe' | 'moderate' | 'none';

// Normalize drug names for API calls (lowercase, replace spaces with hyphens)
export const normalizeDrugNameForAPI = (name: string): string => {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]/g, ''); // Remove special characters except hyphens
};

export interface InteractionResult {
  hasInteractions: boolean;
  severity: InteractionSeverity | null;
  interactions: {
    conflictingDrug: string;
    severity: InteractionSeverity;
    description: string;
  }[];
}

// Map API severity to our app's severity
const mapSeverity = (apiSeverity: string): InteractionSeverity => {
  const severity = apiSeverity.toLowerCase();
  if (severity.includes('severe') || severity.includes('contraindicated')) {
    return 'strong';
  } else if (severity.includes('moderate')) {
    return 'strong';
  } else if (severity.includes('mild') || severity.includes('minor')) {
    return 'mild';
  } else if (severity === 'none') {
    return 'none';
  } else {
    return 'mild'; // Default to mild for unknown severities
  }
};

export const checkDrugInteractions = async (
  newDrugName: string, 
  existingDrugs: string[]
): Promise<InteractionResult> => {
  const foundInteractions: {
    conflictingDrug: string;
    severity: InteractionSeverity;
    description: string;
  }[] = [];

  let maxSeverity: InteractionSeverity | null = null;

  try {
    // Check each existing drug against the new drug using the API
    for (const existingDrug of existingDrugs) {
      const normalizedNewDrug = normalizeDrugNameForAPI(newDrugName);
      const normalizedExistingDrug = normalizeDrugNameForAPI(existingDrug);
      
      // Skip if the drugs are the same
      if (normalizedNewDrug === normalizedExistingDrug) {
        continue;
      }

      try {
        const response = await fetch(
          `${Config.API_URL}/drug-interactions/${normalizedNewDrug}/${normalizedExistingDrug}`,
          {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
            },
            // Add timeout
            signal: AbortSignal.timeout(10000)
          }
        );

        if (response.ok) {
          const data = await response.json();
          
          // Check if there's an actual interaction (not 'none')
          if (data.severity && data.severity !== 'none') {
            const mappedSeverity = mapSeverity(data.severity);
            
            foundInteractions.push({
              conflictingDrug: existingDrug,
              severity: mappedSeverity,
              description: data.description || 'Interaction detected between these medications.'
            });

            // Update max severity (strong > mild)
            if (maxSeverity === null || 
                (mappedSeverity === 'strong' && maxSeverity === 'mild')) {
              maxSeverity = mappedSeverity;
            }
          }
        } else {
          console.warn(`Failed to check interaction between ${newDrugName} and ${existingDrug}: ${response.status}`);
        }
      } catch (error) {
        console.warn(`Error checking interaction between ${newDrugName} and ${existingDrug}:`, error);
        // Continue with other drugs even if one fails
      }
    }
  } catch (error) {
    console.error('Error in drug interaction checking:', error);
    // Return empty result if there's a general error
  }

  return {
    hasInteractions: foundInteractions.length > 0,
    severity: maxSeverity,
    interactions: foundInteractions
  };
};
