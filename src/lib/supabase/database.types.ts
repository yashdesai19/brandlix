
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activity_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"entity_id": string | null,"entity_type": string,"id": number,"meta": NonNullable<Json>,"summary": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: never,"meta"?: NonNullable<Json>,"summary": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: never,"meta"?: NonNullable<Json>,"summary"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"approval_events": {
                  Row: {
                    "created_at": string,"feedback": string | null,"file_version_id": string,"id": number,"reviewer_id": string | null,"status": Database["public"]['Enums']["approval_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"feedback"?: string | null,"file_version_id": string,"id"?: never,"reviewer_id"?: string | null,"status": Database["public"]['Enums']["approval_status"]
                  }
                  Update: {
                    "created_at"?: string,"feedback"?: string | null,"file_version_id"?: string,"id"?: never,"reviewer_id"?: string | null,"status"?: Database["public"]['Enums']["approval_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "approval_events_file_version_id_fkey"
      columns: ["file_version_id"]
isOneToOne: false
      referencedRelation: "file_version_status"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "approval_events_file_version_id_fkey"
      columns: ["file_version_id"]
isOneToOne: false
      referencedRelation: "file_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "approval_events_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"clients": {
                  Row: {
                    "address": string | null,"company_name": string,"contact_person": string | null,"created_at": string,"email": string | null,"id": string,"notes": string | null,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"company_name": string,"contact_person"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"company_name"?: string,"contact_person"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"daily_reports": {
                  Row: {
                    "completed_work": string,"created_at": string,"created_by": string | null,"hours": number | null,"id": string,"notes": string | null,"pending_work": string | null,"project_id": string | null,"report_date": string,"staff_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_work": string,"created_at"?: string,"created_by"?: string | null,"hours"?: number | null,"id"?: string,"notes"?: string | null,"pending_work"?: string | null,"project_id"?: string | null,"report_date"?: string,"staff_id": string,"updated_at"?: string
                  }
                  Update: {
                    "completed_work"?: string,"created_at"?: string,"created_by"?: string | null,"hours"?: number | null,"id"?: string,"notes"?: string | null,"pending_work"?: string | null,"project_id"?: string | null,"report_date"?: string,"staff_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "daily_reports_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "daily_reports_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "daily_reports_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "daily_reports_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff_payment_summary"
      referencedColumns: ["staff_id"]
    }
                  ]
                },"file_assets": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"kind": Database["public"]['Enums']["file_kind"],"project_id": string,"task_id": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["file_kind"],"project_id": string,"task_id"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["file_kind"],"project_id"?: string,"task_id"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "file_assets_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "file_assets_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "file_assets_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"file_versions": {
                  Row: {
                    "asset_id": string,"created_at": string,"id": string,"mime_type": string | null,"original_name": string,"preview_path": string | null,"size_bytes": number,"storage_path": string,"uploaded_by": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id": string,"created_at"?: string,"id"?: string,"mime_type"?: string | null,"original_name": string,"preview_path"?: string | null,"size_bytes": number,"storage_path": string,"uploaded_by"?: string | null,"version"?: number
                  }
                  Update: {
                    "asset_id"?: string,"created_at"?: string,"id"?: string,"mime_type"?: string | null,"original_name"?: string,"preview_path"?: string | null,"size_bytes"?: number,"storage_path"?: string,"uploaded_by"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "file_versions_asset_id_fkey"
      columns: ["asset_id"]
isOneToOne: false
      referencedRelation: "file_assets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "file_versions_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"inquiries": {
                  Row: {
                    "admin_notes": string | null,"budget": string | null,"client_id": string | null,"company": string | null,"created_at": string,"email": string,"id": string,"ip_hash": string | null,"message": string | null,"name": string,"package": string | null,"phone": string | null,"reference": string,"services": (string)[],"source": string,"status": Database["public"]['Enums']["inquiry_status"],"timeline": string | null,"updated_at": string,"user_agent": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_notes"?: string | null,"budget"?: string | null,"client_id"?: string | null,"company"?: string | null,"created_at"?: string,"email": string,"id"?: string,"ip_hash"?: string | null,"message"?: string | null,"name": string,"package"?: string | null,"phone"?: string | null,"reference"?: string,"services"?: (string)[],"source"?: string,"status"?: Database["public"]['Enums']["inquiry_status"],"timeline"?: string | null,"updated_at"?: string,"user_agent"?: string | null
                  }
                  Update: {
                    "admin_notes"?: string | null,"budget"?: string | null,"client_id"?: string | null,"company"?: string | null,"created_at"?: string,"email"?: string,"id"?: string,"ip_hash"?: string | null,"message"?: string | null,"name"?: string,"package"?: string | null,"phone"?: string | null,"reference"?: string,"services"?: (string)[],"source"?: string,"status"?: Database["public"]['Enums']["inquiry_status"],"timeline"?: string | null,"updated_at"?: string,"user_agent"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "inquiries_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    }
                  ]
                },"meeting_participants": {
                  Row: {
                    "client_id": string | null,"guest_email": string | null,"guest_name": string | null,"id": string,"meeting_id": string,"staff_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id"?: string | null,"guest_email"?: string | null,"guest_name"?: string | null,"id"?: string,"meeting_id": string,"staff_id"?: string | null
                  }
                  Update: {
                    "client_id"?: string | null,"guest_email"?: string | null,"guest_name"?: string | null,"id"?: string,"meeting_id"?: string,"staff_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "meeting_participants_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_participants_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "meetings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_participants_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_participants_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff_payment_summary"
      referencedColumns: ["staff_id"]
    }
                  ]
                },"meetings": {
                  Row: {
                    "agenda": string | null,"created_at": string,"created_by": string | null,"ends_at": string,"follow_ups": string | null,"id": string,"meeting_url": string | null,"notes": string | null,"project_id": string | null,"starts_at": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agenda"?: string | null,"created_at"?: string,"created_by"?: string | null,"ends_at": string,"follow_ups"?: string | null,"id"?: string,"meeting_url"?: string | null,"notes"?: string | null,"project_id"?: string | null,"starts_at": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "agenda"?: string | null,"created_at"?: string,"created_by"?: string | null,"ends_at"?: string,"follow_ups"?: string | null,"id"?: string,"meeting_url"?: string | null,"notes"?: string | null,"project_id"?: string | null,"starts_at"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meetings_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meetings_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "author_id": string | null,"body": string,"created_at": string,"id": string,"kind": Database["public"]['Enums']["message_kind"],"pinned": boolean,"project_id": string | null,"task_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["message_kind"],"pinned"?: boolean,"project_id"?: string | null,"task_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["message_kind"],"pinned"?: boolean,"project_id"?: string | null,"task_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"payouts": {
                  Row: {
                    "amount_paise": number,"created_at": string,"created_by": string | null,"id": string,"method": Database["public"]['Enums']["payment_method"],"notes": string | null,"paid_on": string,"reference": string | null,"updated_at": string,"work_entry_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"created_at"?: string,"created_by"?: string | null,"id"?: string,"method"?: Database["public"]['Enums']["payment_method"],"notes"?: string | null,"paid_on"?: string,"reference"?: string | null,"updated_at"?: string,"work_entry_id": string
                  }
                  Update: {
                    "amount_paise"?: number,"created_at"?: string,"created_by"?: string | null,"id"?: string,"method"?: Database["public"]['Enums']["payment_method"],"notes"?: string | null,"paid_on"?: string,"reference"?: string | null,"updated_at"?: string,"work_entry_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payouts_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payouts_work_entry_id_fkey"
      columns: ["work_entry_id"]
isOneToOne: false
      referencedRelation: "work_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payouts_work_entry_id_fkey"
      columns: ["work_entry_id"]
isOneToOne: false
      referencedRelation: "work_entry_balances"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "active": boolean,"created_at": string,"full_name": string,"id": string,"role": Database["public"]['Enums']["app_role"] | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"full_name"?: string,"id": string,"role"?: Database["public"]['Enums']["app_role"] | null,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"full_name"?: string,"id"?: string,"role"?: Database["public"]['Enums']["app_role"] | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"project_assignees": {
                  Row: {
                    "assigned_at": string,"project_id": string,"role": string | null,"staff_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_at"?: string,"project_id": string,"role"?: string | null,"staff_id": string
                  }
                  Update: {
                    "assigned_at"?: string,"project_id"?: string,"role"?: string | null,"staff_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_assignees_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "project_assignees_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "project_assignees_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff_payment_summary"
      referencedColumns: ["staff_id"]
    }
                  ]
                },"projects": {
                  Row: {
                    "budget_paise": number | null,"category": Database["public"]['Enums']["project_category"],"client_id": string,"code": string,"completed_at": string | null,"created_at": string,"created_by": string | null,"deadline": string | null,"description": string | null,"id": string,"name": string,"notes": string | null,"reference_links": (string)[],"start_date": string | null,"status": Database["public"]['Enums']["project_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "budget_paise"?: number | null,"category"?: Database["public"]['Enums']["project_category"],"client_id": string,"code"?: string,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"deadline"?: string | null,"description"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"reference_links"?: (string)[],"start_date"?: string | null,"status"?: Database["public"]['Enums']["project_status"],"updated_at"?: string
                  }
                  Update: {
                    "budget_paise"?: number | null,"category"?: Database["public"]['Enums']["project_category"],"client_id"?: string,"code"?: string,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"deadline"?: string | null,"description"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"reference_links"?: (string)[],"start_date"?: string | null,"status"?: Database["public"]['Enums']["project_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "projects_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projects_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"staff": {
                  Row: {
                    "agreed_rate_paise": number | null,"avatar_path": string | null,"created_at": string,"email": string | null,"full_name": string,"id": string,"joined_on": string | null,"notes": string | null,"phone": string | null,"rate_type": Database["public"]['Enums']["rate_type"] | null,"skills": (string)[],"status": Database["public"]['Enums']["record_status"],"updated_at": string,"user_id": string | null,"work_type": Database["public"]['Enums']["work_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "agreed_rate_paise"?: number | null,"avatar_path"?: string | null,"created_at"?: string,"email"?: string | null,"full_name": string,"id"?: string,"joined_on"?: string | null,"notes"?: string | null,"phone"?: string | null,"rate_type"?: Database["public"]['Enums']["rate_type"] | null,"skills"?: (string)[],"status"?: Database["public"]['Enums']["record_status"],"updated_at"?: string,"user_id"?: string | null,"work_type": Database["public"]['Enums']["work_type"]
                  }
                  Update: {
                    "agreed_rate_paise"?: number | null,"avatar_path"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string,"id"?: string,"joined_on"?: string | null,"notes"?: string | null,"phone"?: string | null,"rate_type"?: Database["public"]['Enums']["rate_type"] | null,"skills"?: (string)[],"status"?: Database["public"]['Enums']["record_status"],"updated_at"?: string,"user_id"?: string | null,"work_type"?: Database["public"]['Enums']["work_type"]
                  }
                  Relationships: [
                    
                  ]
                },"task_assignees": {
                  Row: {
                    "assigned_at": string,"staff_id": string,"task_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_at"?: string,"staff_id": string,"task_id": string
                  }
                  Update: {
                    "assigned_at"?: string,"staff_id"?: string,"task_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_assignees_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "task_assignees_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff_payment_summary"
      referencedColumns: ["staff_id"]
    },{
      foreignKeyName: "task_assignees_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "completed_at": string | null,"created_at": string,"created_by": string | null,"description": string | null,"due_date": string | null,"feedback": string | null,"id": string,"position": number,"priority": Database["public"]['Enums']["task_priority"],"project_id": string,"revision_count": number,"status": Database["public"]['Enums']["task_status"],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_date"?: string | null,"feedback"?: string | null,"id"?: string,"position"?: number,"priority"?: Database["public"]['Enums']["task_priority"],"project_id": string,"revision_count"?: number,"status"?: Database["public"]['Enums']["task_status"],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_date"?: string | null,"feedback"?: string | null,"id"?: string,"position"?: number,"priority"?: Database["public"]['Enums']["task_priority"],"project_id"?: string,"revision_count"?: number,"status"?: Database["public"]['Enums']["task_status"],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"work_entries": {
                  Row: {
                    "created_at": string,"created_by": string | null,"description": string,"gross_paise": number | null,"id": string,"notes": string | null,"project_id": string | null,"quantity": number,"rate_paise": number,"rate_type": Database["public"]['Enums']["rate_type"],"staff_id": string,"updated_at": string,"work_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"description": string,"gross_paise"?: never,"id"?: string,"notes"?: string | null,"project_id"?: string | null,"quantity"?: number,"rate_paise": number,"rate_type": Database["public"]['Enums']["rate_type"],"staff_id": string,"updated_at"?: string,"work_date"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"description"?: string,"gross_paise"?: never,"id"?: string,"notes"?: string | null,"project_id"?: string | null,"quantity"?: number,"rate_paise"?: number,"rate_type"?: Database["public"]['Enums']["rate_type"],"staff_id"?: string,"updated_at"?: string,"work_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_entries_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_entries_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_entries_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_entries_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff_payment_summary"
      referencedColumns: ["staff_id"]
    }
                  ]
                }
          }
          Views: {
            "file_version_status": {
                  Row: {
                    "approval_status": Database["public"]['Enums']["approval_status"] | null,"asset_id": string,"created_at": string,"id": string,"last_feedback": string | null,"mime_type": string | null,"original_name": string,"preview_path": string | null,"reviewed_at": string | null,"size_bytes": number,"storage_path": string,"uploaded_by": string | null,"version": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "file_versions_asset_id_fkey"
      columns: ["asset_id"]
isOneToOne: false
      referencedRelation: "file_assets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "file_versions_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_payment_summary": {
                  Row: {
                    "balance_paise": number | null,"full_name": string,"gross_paise": number | null,"paid_paise": number | null,"staff_id": string,"status": Database["public"]['Enums']["record_status"],"work_type": Database["public"]['Enums']["work_type"]
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"work_entry_balances": {
                  Row: {
                    "balance_paise": number | null,"description": string,"gross_paise": number | null,"id": string,"last_paid_on": string | null,"paid_paise": number | null,"payment_status": Database["public"]['Enums']["payment_status"] | null,"project_id": string | null,"quantity": number,"rate_paise": number,"rate_type": Database["public"]['Enums']["rate_type"],"staff_id": string,"work_date": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "work_entries_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_entries_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_entries_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff_payment_summary"
      referencedColumns: ["staff_id"]
    }
                  ]
                }
          }
          Functions: {
            "assert_entry_not_overpaid":
{ Args: { "entry_id": string }; Returns: undefined
                           },
"format_inr":
{ Args: { "paise": number }; Returns: string
                           },
"humanize":
{ Args: { "value": string }; Returns: string
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           }
          }
          Enums: {
            "app_role": "admin"|"freelancer"|"client","approval_status": "pending_review"|"approved"|"revision_required","file_kind": "reference"|"draft"|"final","inquiry_status": "new"|"contacted"|"qualified"|"converted"|"closed"|"spam","message_kind": "note"|"announcement"|"comment","payment_method": "upi"|"bank_transfer"|"cash"|"cheque"|"card"|"other","payment_status": "pending"|"partially_paid"|"paid","project_category": "logo_branding"|"social_media"|"brochure_catalogue"|"packaging"|"print"|"other","project_status": "new"|"in_progress"|"review"|"approved"|"on_hold"|"completed","rate_type": "per_design"|"per_project"|"hourly","record_status": "active"|"inactive","task_priority": "low"|"medium"|"high"|"urgent","task_status": "todo"|"in_progress"|"submitted"|"revision_required"|"completed","work_type": "full_time"|"freelance"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "app_role": ["admin", "freelancer", "client"],"approval_status": ["pending_review", "approved", "revision_required"],"file_kind": ["reference", "draft", "final"],"inquiry_status": ["new", "contacted", "qualified", "converted", "closed", "spam"],"message_kind": ["note", "announcement", "comment"],"payment_method": ["upi", "bank_transfer", "cash", "cheque", "card", "other"],"payment_status": ["pending", "partially_paid", "paid"],"project_category": ["logo_branding", "social_media", "brochure_catalogue", "packaging", "print", "other"],"project_status": ["new", "in_progress", "review", "approved", "on_hold", "completed"],"rate_type": ["per_design", "per_project", "hourly"],"record_status": ["active", "inactive"],"task_priority": ["low", "medium", "high", "urgent"],"task_status": ["todo", "in_progress", "submitted", "revision_required", "completed"],"work_type": ["full_time", "freelance"]
          }
        }
} as const
