// Test for the drug interaction checker functionality
// This file tests the live API endpoint for drug interactions

const axios = require('axios');

const API_BASE_URL = 'http://localhost:3000';

// Test function that calls the live API endpoint
const checkTwoDrugInteractions = async (drugName1, drugName2) => {
    try {
        const response = await axios.get(
            `${API_BASE_URL}/drug-interactions/${drugName1}/${drugName2}`
        );

        if (response.status === 200) {
            const data = response.data;
            
            return {
                hasInteractions: data.severity !== 'none',
                severity: data.severity === 'none' ? null : data.severity,
                interactions: data.severity !== 'none' ? [{
                    conflictingDrug: drugName2,
                    severity: data.severity,
                    description: data.description
                }] : []
            };
        }
    } catch (error) {
        console.error(`Error checking interaction between ${drugName1} and ${drugName2}:`, error.message);
        return {
            hasInteractions: false,
            severity: null,
            interactions: []
        };
    }
};

console.log('Testing Drug Interaction Checker with Live API...\n');

// Test cases
const testCases = [
    ['warfarin', 'omega-3'],
    ['warfarin', 'vitamin-e'],
    ['iron', 'calcium'],
    ['zinc', 'iron'],
    ['aspirin', 'fish-oil'],
    ['vitamin-d', 'calcium'], // No interaction
    ['warfarin', 'vitamin-c'], // No interaction
];

async function runTests() {
    for (const [drug1, drug2] of testCases) {
        try {
            console.log(`Testing ${drug1} + ${drug2}:`);
            const result = await checkTwoDrugInteractions(drug1, drug2);
            console.log(`  Has interactions: ${result.hasInteractions}`);
            if (result.hasInteractions) {
                console.log(`  Severity: ${result.severity}`);
                console.log(`  Description: ${result.interactions[0].description}`);
            } else {
                console.log(`  No interactions found`);
            }
            console.log('');
        } catch (error) {
            console.error(`  Error testing ${drug1} + ${drug2}:`, error.message);
            console.log('');
        }
    }
}

// Run the tests
runTests();
