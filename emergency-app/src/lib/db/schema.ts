// Comprehensive Database Schema for Emergency Services Management System
import type { InferModel } from 'drizzle-orm';

// ============ CORE TABLES ============

export interface User {
	id: string;
	username: string;
	email: string;
	password_hash: string;
	first_name: string;
	last_name: string;
	badge_number?: string;
	role: 'admin' | 'dispatcher' | 'supervisor' | 'officer' | 'medic' | 'firefighter' | 'sar_member' | 'civil_defense';
	agency_id: string;
	status: 'active' | 'inactive' | 'suspended';
	created_at: string;
	updated_at: string;
}

export interface Agency {
	id: string;
	name: string;
	type: 'police' | 'fire' | 'ems' | 'sar' | 'civil_defense' | 'multi';
	address: string;
	phone: string;
	email: string;
	jurisdiction: string;
	settings: string; // JSON
	created_at: string;
}

export interface Permission {
	id: string;
	role: string;
	module: string;
	can_read: boolean;
	can_write: boolean;
	can_delete: boolean;
	can_admin: boolean;
}

// ============ CALL CENTER & DISPATCH ============

export interface Call {
	id: string;
	call_number: string;
	caller_name?: string;
	caller_phone: string;
	caller_location?: string;
	call_type: 'emergency' | 'non_emergency' | 'admin';
	priority: 1 | 2 | 3 | 4 | 5;
	nature: string;
	notes: string;
	received_by: string; // user_id
	received_at: string;
	ended_at?: string;
	duration?: number; // seconds
	recording_path?: string;
	status: 'active' | 'dispatched' | 'completed' | 'cancelled';
	created_at: string;
}

export interface Incident {
	id: string;
	incident_number: string;
	call_id?: string;
	type: 'police' | 'fire' | 'medical' | 'rescue' | 'hazmat' | 'other';
	category: string;
	priority: 1 | 2 | 3 | 4 | 5;
	status: 'pending' | 'dispatched' | 'enroute' | 'onscene' | 'resolved' | 'cancelled';
	location_address: string;
	location_lat?: number;
	location_lng?: number;
	description: string;
	notes: string;
	created_by: string; // user_id
	assigned_units: string; // JSON array of unit IDs
	created_at: string;
	dispatched_at?: string;
	resolved_at?: string;
}

export interface Unit {
	id: string;
	unit_number: string;
	agency_id: string;
	type: 'patrol' | 'ambulance' | 'engine' | 'ladder' | 'rescue' | 'hazmat' | 'command' | 'support';
	status: 'available' | 'dispatched' | 'enroute' | 'onscene' | 'busy' | 'offline';
	current_location_lat?: number;
	current_location_lng?: number;
	assigned_personnel: string; // JSON array of user IDs
	equipment: string; // JSON
	last_updated: string;
	created_at: string;
}

export interface UnitLog {
	id: string;
	unit_id: string;
	incident_id?: string;
	status: string;
	location_lat?: number;
	location_lng?: number;
	notes: string;
	logged_by: string; // user_id
	logged_at: string;
}

// ============ POLICE MODULE ============

export interface PoliceCase {
	id: string;
	case_number: string;
	incident_id?: string;
	type: 'investigation' | 'arrest' | 'citation' | 'warrant' | 'other';
	classification: string;
	status: 'open' | 'under_investigation' | 'closed' | 'suspended';
	primary_officer: string; // user_id
	assigned_officers: string; // JSON array
	suspects: string; // JSON
	victims: string; // JSON
	witnesses: string; // JSON
	narrative: string;
	evidence_ids: string; // JSON array
	created_at: string;
	closed_at?: string;
}

export interface Evidence {
	id: string;
	case_id: string;
	evidence_number: string;
	type: string;
	description: string;
	location_found: string;
	collected_by: string; // user_id
	collected_at: string;
	chain_of_custody: string; // JSON array
	storage_location: string;
	status: 'collected' | 'stored' | 'analyzed' | 'released' | 'destroyed';
	photos: string; // JSON array of paths
}

export interface PatrolLog {
	id: string;
	officer_id: string;
	unit_id: string;
	shift_start: string;
	shift_end?: string;
	activities: string; // JSON array
	mileage_start?: number;
	mileage_end?: number;
	notes: string;
}

// ============ FIRE MODULE ============

export interface FireIncident {
	id: string;
	incident_id: string;
	fire_type: 'structure' | 'vehicle' | 'wildland' | 'hazmat' | 'rescue' | 'other';
	alarm_level: number;
	origin: string;
	cause?: string;
	suppression_method: string;
	estimated_damage?: number;
	injuries?: number;
	fatalities?: number;
	exposures: string; // JSON
	weather_conditions: string;
	narrative: string;
	created_at: string;
}

export interface FireApparatus {
	id: string;
	apparatus_number: string;
	type: 'engine' | 'ladder' | 'rescue' | 'tanker' | 'brush' | 'command';
	status: 'in_service' | 'out_of_service' | 'maintenance' | 'reserve';
	water_capacity?: number;
	pump_capacity?: number;
	ladder_length?: number;
	last_service: string;
	mileage: number;
	equipment: string; // JSON
}

export interface Hydrant {
	id: string;
	hydrant_number: string;
	location_address: string;
	location_lat: number;
	location_lng: number;
	type: 'wet' | 'dry';
	flow_rate: number; // GPM
	pressure: number; // PSI
	condition: 'good' | 'fair' | 'poor' | 'out_of_service';
	last_inspection: string;
	notes: string;
}

export interface FireInspection {
	id: string;
	property_address: string;
	property_type: string;
	inspector_id: string; // user_id
	inspection_date: string;
	violations: string; // JSON array
	status: 'passed' | 'failed' | 'reinspection_required';
	notes: string;
	photos: string; // JSON array
}

// ============ EMS/AMBULANCE MODULE ============

export interface PatientCareReport {
	id: string;
	pcr_number: string;
	incident_id: string;
	patient_name: string;
	patient_age?: number;
	patient_gender?: 'male' | 'female' | 'other';
	patient_dob?: string;
	chief_complaint: string;
	vital_signs: string; // JSON array of vitals
	medications_administered: string; // JSON array
	procedures: string; // JSON array
	allergies: string;
	medical_history: string;
	assessment: string;
	treatment: string;
	disposition: 'transported' | 'refused' | 'deceased' | 'cancelled';
	transport_destination?: string;
	provider_id: string; // user_id
	created_at: string;
}

export interface MedicalInventory {
	id: string;
	item_name: string;
	category: 'medication' | 'equipment' | 'supply';
	quantity: number;
	unit_of_measure: string;
	expiration_date?: string;
	location: string;
	reorder_level: number;
	cost_per_unit?: number;
	last_restocked: string;
}

export interface AmbulanceUnit {
	id: string;
	unit_id: string; // references Unit
	als_level: boolean; // true = ALS, false = BLS
	equipment_list: string; // JSON
	medications_onboard: string; // JSON
	last_inspection: string;
	inspection_status: 'current' | 'due' | 'overdue';
}

// ============ SEARCH & RESCUE MODULE ============

export interface SARMission {
	id: string;
	mission_number: string;
	incident_id?: string;
	mission_type: 'land' | 'water' | 'urban' | 'wilderness' | 'cave' | 'mountain';
	subject_name: string;
	subject_description: string;
	last_known_location: string;
	location_lat?: number;
	location_lng?: number;
	search_area: string; // GeoJSON
	weather: string;
	terrain: string;
	status: 'planning' | 'active' | 'suspended' | 'completed' | 'cancelled';
	team_leader: string; // user_id
	teams_deployed: string; // JSON array
	resources: string; // JSON
	timeline: string; // JSON array of events
	outcome: string;
	created_at: string;
	completed_at?: string;
}

export interface SAREquipment {
	id: string;
	equipment_name: string;
	type: 'rope' | 'radio' | 'medical' | 'navigation' | 'shelter' | 'vehicle' | 'other';
	condition: 'good' | 'fair' | 'needs_maintenance' | 'out_of_service';
	last_inspection: string;
	location: string;
	assigned_to?: string; // user_id or null
	notes: string;
}

export interface SARTeam {
	id: string;
	team_name: string;
	specialty: string;
	members: string; // JSON array of user IDs
	certifications: string; // JSON
	equipment_assigned: string; // JSON array of equipment IDs
	status: 'active' | 'standby' | 'deployed' | 'inactive';
}

// ============ CIVIL DEFENSE MODULE ============

export interface Shelter {
	id: string;
	shelter_name: string;
	location_address: string;
	location_lat: number;
	location_lng: number;
	capacity: number;
	current_occupancy: number;
	amenities: string; // JSON array
	status: 'closed' | 'standby' | 'open' | 'full';
	contact_person: string;
	contact_phone: string;
	supplies: string; // JSON
	opened_at?: string;
	closed_at?: string;
}

export interface EmergencyAlert {
	id: string;
	alert_type: 'weather' | 'disaster' | 'evacuation' | 'all_clear' | 'test';
	severity: 'extreme' | 'severe' | 'moderate' | 'minor' | 'info';
	title: string;
	message: string;
	affected_areas: string; // JSON array
	issued_by: string; // user_id
	issued_at: string;
	expires_at?: string;
	status: 'active' | 'updated' | 'cancelled' | 'expired';
}

export interface CivilDefenseResource {
	id: string;
	resource_name: string;
	type: 'personnel' | 'equipment' | 'supply' | 'facility' | 'vehicle';
	quantity: number;
	location: string;
	status: 'available' | 'deployed' | 'reserved' | 'unavailable';
	contact_info: string;
	notes: string;
}

export interface DisasterPlan {
	id: string;
	plan_name: string;
	disaster_type: string;
	agencies_involved: string; // JSON array of agency IDs
	procedures: string; // JSON
	resources_required: string; // JSON
	evacuation_routes: string; // GeoJSON
	shelters_designated: string; // JSON array of shelter IDs
	last_reviewed: string;
	status: 'active' | 'draft' | 'archived';
}

// ============ INTER-AGENCY SHARING ============

export interface SharedIncident {
	id: string;
	incident_id: string;
	sharing_agency_id: string;
	receiving_agency_id: string;
	share_level: 'view_only' | 'collaborate' | 'full_control';
	shared_at: string;
	shared_by: string; // user_id
	expires_at?: string;
	notes: string;
}

export interface AgencyCollaboration {
	id: string;
	name: string;
	description: string;
	agencies: string; // JSON array of agency IDs
	incident_ids: string; // JSON array
	status: 'active' | 'completed' | 'suspended';
	created_at: string;
	created_by: string; // user_id
}

// ============ REPORTING & ANALYTICS ============

export interface Report {
	id: string;
	report_type: string;
	title: string;
	generated_by: string; // user_id
	parameters: string; // JSON
	data: string; // JSON
	generated_at: string;
	format: 'pdf' | 'csv' | 'json';
	file_path?: string;
}

// ============ AUDIT LOG ============

export interface AuditLog {
	id: string;
	user_id: string;
	action: string;
	entity_type: string;
	entity_id: string;
	old_values?: string; // JSON
	new_values?: string; // JSON
	ip_address?: string;
	timestamp: string;
}

// ============ SYNC ENGINE ============

export interface SyncLog {
	id: string;
	entity_type: string;
	entity_id: string;
	operation: 'create' | 'update' | 'delete';
	local_timestamp: string;
	server_timestamp?: string;
	sync_status: 'pending' | 'synced' | 'conflict' | 'failed';
	conflict_resolution?: string;
	error_message?: string;
}

export interface SyncConfig {
	id: string;
	sync_enabled: boolean;
	sync_mode: 'realtime' | 'scheduled' | 'manual';
	sync_interval?: number; // minutes
	last_sync: string;
	backend_type?: 'supabase' | 'digitalocean' | 'railway' | 'custom';
	backend_url?: string;
	backend_key?: string;
}
