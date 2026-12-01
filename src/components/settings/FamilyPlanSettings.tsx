import { useState } from 'react'
import { Users, Plus } from 'lucide-react'
import FamilyInvitationPreview from './FamilyInvitationPreview'
import { DUPLICATE_EMAIL_MESSAGE, INVALID_EMAIL_MESSAGE, isValidInvitationEmail } from './invitationEmail'
import styles from './FamilyPlanSettings.module.css'

const ADMIN_EMAIL = 'admin@acme.com'

interface FamilyMember {
  id: string
  name: string
  email: string
  status: 'pending' | 'active' | 'removed'
  joinedAt?: string
}

export default function FamilyPlanSettings() {
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([
    { id: '1', name: 'Alice Johnson', email: 'alice@example.com', status: 'active', joinedAt: '2026-06-15' },
    { id: '2', name: 'Bob Smith', email: 'bob@example.com', status: 'pending' },
    { id: '3', name: 'Charlie Lee', email: 'charlie@example.com', status: 'pending' },
  ])

  const activeCount = familyMembers.filter((m) => m.status === 'active').length + 1 // +1 for the admin
  const pendingCount = familyMembers.filter((m) => m.status === 'pending').length

  const handleSendTest = (email: string): { success: boolean; message?: string } => {
    const normalizedEmail = email.trim().toLowerCase()
    if (!isValidInvitationEmail(normalizedEmail)) {
      return { success: false, message: INVALID_EMAIL_MESSAGE }
    }
    const alreadyInvited = [ADMIN_EMAIL, ...familyMembers.map((member) => member.email)]
      .some((existingEmail) => existingEmail.toLowerCase() === normalizedEmail)
    if (alreadyInvited) {
      return { success: false, message: DUPLICATE_EMAIL_MESSAGE }
    }
    const name = normalizedEmail.split('@')[0].replace(/[._-]+/g, ' ')
    setFamilyMembers((members) => [
      ...members,
      {
        id: 'invite-' + Date.now() + '-' + members.length,
        name: name.charAt(0).toUpperCase() + name.slice(1),
        email: normalizedEmail,
        status: 'pending',
      },
    ])
    return { success: true }
  }

  /** Map a member status to the matching pill modifier class. */
  const statusClass = (status: FamilyMember['status']) => {
    if (status === 'active') return styles.statusActive
    if (status === 'pending') return styles.statusPending
    return styles.statusRemoved
  }

  return (
    <div>
      {/* Page header */}
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>Family Plan Settings</h2>
        <p className={styles.sectionSubtitle}>
          Manage your family plan members and invitation preferences
        </p>
      </div>

      {/* Members overview */}
      <div className={styles.membersBlock}>
        <div className={styles.membersBar}>
          <div className={styles.membersTitleGroup}>
            <Users size={20} className={styles.membersIcon} aria-hidden="true" />
            <h3 className={styles.membersHeading}>Family Members</h3>
            <span className={styles.badgeActive}>{activeCount} active</span>
            {pendingCount > 0 && (
              <span className={styles.badgePending}>{pendingCount} pending</span>
            )}
          </div>
          <button className={styles.addButton}>
            <Plus size={14} aria-hidden="true" />
            Add Member
          </button>
        </div>

        <div className={styles.membersList}>
          {/* Admin row */}
          <div className={`${styles.memberRow} ${styles.memberRowAdmin}`}>
            <div className={styles.avatarGroup}>
              <div className={styles.avatarAdmin} aria-hidden="true">A</div>
              <div>
                <div className={styles.memberNameRow}>
                  <span className={styles.memberName}>You (Admin)</span>
                  <span className={styles.ownerBadge}>Owner</span>
                </div>
                <div className={styles.memberEmail}>{ADMIN_EMAIL}</div>
              </div>
            </div>
          </div>

          {familyMembers.map((member, index) => (
            <div
              key={member.id}
              className={`${styles.memberRow}${index < familyMembers.length - 1 ? ` ${styles.memberRowDivider}` : ''}`}
            >
              <div className={styles.avatarGroup}>
                <div className={styles.avatarMember} aria-hidden="true">
                  {member.name.charAt(0)}
                </div>
                <div>
                  <div className={styles.memberName}>{member.name}</div>
                  <div className={styles.memberEmail}>{member.email}</div>
                </div>
              </div>

              <div className={styles.memberActions}>
                <span className={`${styles.statusPill} ${statusClass(member.status)}`}>
                  {member.status.charAt(0).toUpperCase() + member.status.slice(1)}
                </span>
                {member.joinedAt && (
                  <span className={styles.joinedDate}>
                    Joined {new Date(member.joinedAt).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Invitation preview */}
      <div className={styles.invitationBlock}>
        <FamilyInvitationPreview
          merchantName="Acme Corporation"
          memberCount={activeCount + pendingCount}
          onSendTest={handleSendTest}
        />
      </div>
    </div>
  )
}
