# Add this endpoint to your student_forms router (below list_form_versions).
#
# Why: the router can create/edit sections and fields of a DRAFT version, but the only read endpoint
# (GET /config) returns the latest PUBLISHED version. Without this, the super-admin builder cannot
# load a draft's sections/fields to display or edit them.
#
# Also adds the missing tenant check: any user with student_forms.manage can currently edit another
# tenant's version/section/field by id. check_version_tenant() closes that; call it in the other
# section/field endpoints as well (after get_version_or_404).

def check_version_tenant(user: User, version: StudentFormVersion, db: Session):
    if user.tenant_id and version.tenant_id != user.tenant_id:
        role = db.query(Role).filter(Role.name == user.role).first()
        if not role or not has_permission(role.permissions, "*"):
            raise HTTPException(status_code=403, detail="Cannot access another tenant's form")


@router.get("/versions/{version_id}")
def get_form_version(
    version_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("student_forms.manage")),
):
    version = get_version_or_404(db, version_id)
    check_version_tenant(user, version, db)

    sections = (
        db.query(StudentFormSection)
        .filter(StudentFormSection.version_id == version.id, StudentFormSection.is_active.is_(True))
        .order_by(StudentFormSection.sort_order)
        .all()
    )

    out = []
    for s in sections:
        fields = (
            db.query(StudentFormField)
            .filter(StudentFormField.section_id == s.id, StudentFormField.is_active.is_(True))
            .order_by(StudentFormField.sort_order)
            .all()
        )
        out.append({
            "id": s.id, "key": s.key, "label": s.label, "description": s.description,
            "sort_order": s.sort_order, "is_active": s.is_active,
            "fields": [{
                "id": f.id, "section_id": f.section_id, "key": f.key, "label": f.label,
                "field_type": f.field_type, "placeholder": f.placeholder, "help_text": f.help_text,
                "is_required": f.is_required, "sort_order": f.sort_order, "options": f.options,
                "validation": f.validation, "conditional_rules": f.conditional_rules,
                "maps_to_profile_field": f.maps_to_profile_field, "is_active": f.is_active,
            } for f in fields],
        })

    return {
        "id": version.id, "version_no": version.version_no, "status": version.status,
        "created_at": version.created_at, "published_at": version.published_at,
        "sections": out,
    }
