import { writable } from 'svelte/store';
import { query, execute, generateId, getCurrentTimestamp, logAudit } from '$lib/db/database';
import { getCurrentUser, hasPermission } from './auth.service';
import type { PatientCareReport, MedicalInventory, AmbulanceUnit } from '$lib/db/schema';

export const activePCRs = writable<PatientCareReport[]>([]);
export const lowInventoryItems = writable<MedicalInventory[]>([]);

// ============ PATIENT CARE REPORTS ============

export async function createPCR(pcrData: {
	incident_id: string;
	patient_name: string;
	patient_age?: number;
	patient_gender?: PatientCareReport['patient_gender'];
	patient_dob?: string;
	chief_complaint: string;
	assessment: string;
	treatment: string;
	disposition: PatientCareReport['disposition'];
	transport_destination?: string;
	allergies?: string;
	medical_history?: string;
}): Promise<PatientCareReport> {
	const user = getCurrentUser();
	if (!user || !hasPermission('ems', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();
	const pcrNumber = `PCR-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
	const timestamp = getCurrentTimestamp();

	await execute(
		`INSERT INTO patient_care_reports (id, pcr_number, incident_id, patient_name, patient_age, patient_gender, patient_dob, chief_complaint, vital_signs, medications_administered, procedures, allergies, medical_history, assessment, treatment, disposition, transport_destination, provider_id, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			pcrNumber,
			pcrData.incident_id,
			pcrData.patient_name,
			pcrData.patient_age || null,
			pcrData.patient_gender || null,
			pcrData.patient_dob || null,
			pcrData.chief_complaint,
			'[]',
			'[]',
			'[]',
			pcrData.allergies || '',
			pcrData.medical_history || '',
			pcrData.assessment,
			pcrData.treatment,
			pcrData.disposition,
			pcrData.transport_destination || null,
			user.id,
			timestamp
		]
	);

	const pcr: PatientCareReport = {
		id,
		pcr_number: pcrNumber,
		incident_id: pcrData.incident_id,
		patient_name: pcrData.patient_name,
		patient_age: pcrData.patient_age,
		patient_gender: pcrData.patient_gender,
		patient_dob: pcrData.patient_dob,
		chief_complaint: pcrData.chief_complaint,
		vital_signs: '[]',
		medications_administered: '[]',
		procedures: '[]',
		allergies: pcrData.allergies || '',
		medical_history: pcrData.medical_history || '',
		assessment: pcrData.assessment,
		treatment: pcrData.treatment,
		disposition: pcrData.disposition,
		transport_destination: pcrData.transport_destination,
		provider_id: user.id,
		created_at: timestamp
	};

	await logAudit(user.id, 'create', 'patient_care_report', id, null, pcr);
	return pcr;
}

export async function addVitalSigns(pcrId: string, vitals: any): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('ems', 'write')) {
		throw new Error('Unauthorized');
	}

	const pcrs = await query<PatientCareReport>('SELECT vital_signs FROM patient_care_reports WHERE id = ?', [pcrId]);
	if (pcrs.length === 0) throw new Error('PCR not found');

	const vitalSigns = JSON.parse(pcrs[0].vital_signs || '[]');
	vitalSigns.push({ ...vitals, timestamp: getCurrentTimestamp() });

	await execute('UPDATE patient_care_reports SET vital_signs = ? WHERE id = ?', [
		JSON.stringify(vitalSigns),
		pcrId
	]);
	await logAudit(user.id, 'add_vitals', 'patient_care_report', pcrId);
}

export async function addMedication(pcrId: string, medication: any): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('ems', 'write')) {
		throw new Error('Unauthorized');
	}

	const pcrs = await query<PatientCareReport>(
		'SELECT medications_administered FROM patient_care_reports WHERE id = ?',
		[pcrId]
	);
	if (pcrs.length === 0) throw new Error('PCR not found');

	const medications = JSON.parse(pcrs[0].medications_administered || '[]');
	medications.push({ ...medication, timestamp: getCurrentTimestamp(), administered_by: user.id });

	await execute('UPDATE patient_care_reports SET medications_administered = ? WHERE id = ?', [
		JSON.stringify(medications),
		pcrId
	]);
	await logAudit(user.id, 'add_medication', 'patient_care_report', pcrId);
}

export async function getPCRById(pcrId: string): Promise<PatientCareReport | null> {
	if (!hasPermission('ems', 'read')) throw new Error('Unauthorized');
	const pcrs = await query<PatientCareReport>('SELECT * FROM patient_care_reports WHERE id = ?', [pcrId]);
	return pcrs.length > 0 ? pcrs[0] : null;
}

// ============ MEDICAL INVENTORY ============

export async function addInventoryItem(itemData: {
	item_name: string;
	category: MedicalInventory['category'];
	quantity: number;
	unit_of_measure: string;
	expiration_date?: string;
	location: string;
	reorder_level: number;
	cost_per_unit?: number;
}): Promise<MedicalInventory> {
	const user = getCurrentUser();
	if (!user || !hasPermission('ems', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();
	const timestamp = getCurrentTimestamp();

	await execute(
		`INSERT INTO medical_inventory (id, item_name, category, quantity, unit_of_measure, expiration_date, location, reorder_level, cost_per_unit, last_restocked)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			itemData.item_name,
			itemData.category,
			itemData.quantity,
			itemData.unit_of_measure,
			itemData.expiration_date || null,
			itemData.location,
			itemData.reorder_level,
			itemData.cost_per_unit || null,
			timestamp
		]
	);

	const item: MedicalInventory = {
		id,
		item_name: itemData.item_name,
		category: itemData.category,
		quantity: itemData.quantity,
		unit_of_measure: itemData.unit_of_measure,
		expiration_date: itemData.expiration_date,
		location: itemData.location,
		reorder_level: itemData.reorder_level,
		cost_per_unit: itemData.cost_per_unit,
		last_restocked: timestamp
	};

	await logAudit(user.id, 'create', 'medical_inventory', id, null, item);
	return item;
}

export async function updateInventoryQuantity(itemId: string, quantity: number): Promise<void> {
	const user = getCurrentUser();
	if (!user || !hasPermission('ems', 'write')) {
		throw new Error('Unauthorized');
	}

	await execute('UPDATE medical_inventory SET quantity = ? WHERE id = ?', [quantity, itemId]);
	await logAudit(user.id, 'update_quantity', 'medical_inventory', itemId);
}

export async function getLowInventory(): Promise<MedicalInventory[]> {
	if (!hasPermission('ems', 'read')) throw new Error('Unauthorized');
	return await query<MedicalInventory>(
		'SELECT * FROM medical_inventory WHERE quantity <= reorder_level'
	);
}

export async function getInventory(): Promise<MedicalInventory[]> {
	if (!hasPermission('ems', 'read')) throw new Error('Unauthorized');
	return await query<MedicalInventory>('SELECT * FROM medical_inventory ORDER BY item_name');
}

// ============ AMBULANCE UNITS ============

export async function registerAmbulanceUnit(unitData: {
	unit_id: string;
	als_level: boolean;
}): Promise<AmbulanceUnit> {
	const user = getCurrentUser();
	if (!user || !hasPermission('ems', 'write')) {
		throw new Error('Unauthorized');
	}

	const id = generateId();
	const timestamp = getCurrentTimestamp();

	await execute(
		`INSERT INTO ambulance_units (id, unit_id, als_level, equipment_list, medications_onboard, last_inspection, inspection_status)
		VALUES (?, ?, ?, ?, ?, ?, ?)`,
		[id, unitData.unit_id, unitData.als_level ? 1 : 0, '{}', '{}', timestamp, 'current']
	);

	const ambulance: AmbulanceUnit = {
		id,
		unit_id: unitData.unit_id,
		als_level: unitData.als_level,
		equipment_list: '{}',
		medications_onboard: '{}',
		last_inspection: timestamp,
		inspection_status: 'current'
	};

	await logAudit(user.id, 'create', 'ambulance_unit', id, null, ambulance);
	return ambulance;
}
