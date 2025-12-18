# Echo Invite System - Discord-like UX

## Overview

Echo implements a comprehensive invite system that matches Discord's seamless user experience. The system has three tiers of access control:

1. **Server Invites** - Get users into your server
2. **Channel Invites** - Invite to specific private channels
3. **Direct Member Addition** - Add existing server members to private channels

---

## Server Invites (Primary Entry Point)

### How It Works

All servers in Echo are **private by default** (like Discord). Users must have an invite link to join a server.

### Creating Server Invites

**Method 1: After Creating a Server (Recommended)**

1. Click "Create Server" button
2. Enter server name and submit
3. Success toast appears with "Invite People" action button
4. Click to immediately generate and share invite link

**Method 2: From Server Card**

1. Navigate to `/servers` page
2. Each server card has a prominent **"Invite" button** with UserPlus icon
3. Click to open ServerInviteDialog
4. Create invite with optional max uses
5. Copy invite URL and share

**Method 3: From Sidebar (Power Users)**

1. Hover over server name in sidebar
2. Click the UserPlus icon (appears on hover)
3. Opens ServerInviteDialog

### Invite Features

- **Unlimited or Limited Uses**: Set max uses (0 = unlimited)
- **Active Invite Management**: See all active invites with usage stats
- **One-Click Copy**: Copy invite URL with visual feedback
- **Revoke Anytime**: Delete invites that are no longer needed
- **Helpful Instructions**: Built-in guide explains the invite flow

### Joining via Server Invite

1. Receive invite URL: `https://echo.app/join/[invite-code]`
2. Open link in browser
3. See server details (name, creator, expiry, usage stats)
4. Click "Join Server"
5. Redirected to server channels

---

## Channel Access Control

### Public Channels

- **Automatic Access**: All server members can see and join
- **No Invite Needed**: Appear in sidebar automatically
- **Default Setting**: New channels are public by default

### Private Channels

- **Member-Only Access**: Only specific users can see/access
- **Lock Icon**: Displayed next to channel name in sidebar
- **Private Badge**: Shown in channel header
- **Two Ways to Grant Access**:
  1. Channel invites (invite link)
  2. Direct member addition (add specific users)

---

## Channel Invites (Private Channels Only)

### Creating Channel Invites

1. Open a private channel
2. Click **"Invite Link"** button in channel header
3. ServerInviteDialog opens with channel context
4. Create invite code
5. Copy and share URL

### Joining via Channel Invite

1. Receive invite URL: `https://echo.app/join/[channel-code]`
2. **Important**: User must already be a server member
3. Click link to join private channel
4. If not a server member, error message displays: "You must join the server first"

---

## Direct Member Addition

### Adding Members to Private Channels

1. Open a private channel
2. Click **"Add Members"** button in channel header
3. InviteMembersDialog shows list of all server members
4. Click user to add them to the channel
5. Member immediately gains access

### Requirements

- User must already be a server member
- Only channel admins/owners can add members
- Members appear in channel member list

---

## Complete User Journey

### Scenario 1: New User Joining a Community

```
1. Friend shares server invite: echo.app/join/xyz123
2. User clicks link → sees server details
3. User clicks "Join Server" → becomes server member
4. User sees all public channels automatically
5. Admin adds user to private channels (optional)
6. User receives private channel invite (optional)
```

### Scenario 2: Server Owner Setting Up

```
1. Owner creates new server "My Community"
2. Toast appears: "Server created! Invite people"
3. Owner clicks "Invite People" → ServerInviteDialog opens
4. Owner creates unlimited invite → copies link
5. Owner shares link with team
6. Team members join → automatically see public channels
7. Owner creates private channel for mods
8. Owner uses "Add Members" to add specific mods
```

### Scenario 3: Project Collaboration

```
1. Project lead creates server "Project Alpha"
2. Creates invite with max 10 uses
3. Shares with team → all join server
4. Lead creates public channel: #general
5. Lead creates private channel: #confidential
6. Lead adds only senior members to #confidential
7. Senior members collaborate privately
8. Everyone else uses #general
```

---

## UI Components Reference

### ServerInviteDialog

**Location**: Used in multiple places

- `/servers` page (from server cards)
- Sidebar (from UserPlus button)
- Post-creation flow (automatic prompt)

**Features**:

- Create invites with max uses option
- List active invites with usage count
- Copy invite URLs with feedback
- Revoke invites
- Helpful instructions guide

**Props**:

```tsx
{
  serverId: string;
  serverName: string;
  isOpen: boolean;
  onClose: () => void;
}
```

### ChannelInviteDialog

**Location**: Private channel headers

**Features**:

- Generate channel invite codes
- Display active invites
- Copy/revoke functionality
- Explains server membership requirement

### InviteMembersDialog

**Location**: Private channel headers

**Features**:

- Lists all server members
- Shows current channel members
- One-click add functionality
- Real-time member list updates

---

## Best Practices

### For Server Owners

1. **Create invite immediately** after server creation (use the toast action)
2. **Use unlimited invites** for community servers
3. **Use limited invites** for private/exclusive servers
4. **Revoke old invites** regularly for security
5. **Create public channels** for general discussion
6. **Use private channels** sparingly for sensitive topics

### For Users

1. **Join server first** before trying to access private channels
2. **Ask admins** for access to private channels
3. **Don't share invite links** publicly unless appropriate
4. **Check invite expiry** before sharing

### For Developers

1. **Always show invite after server creation** (implemented via toast)
2. **Make invite buttons prominent** (server cards have large Invite button)
3. **Provide helpful error messages** (e.g., "must join server first")
4. **Guide users through the flow** (built-in instructions in dialogs)

---

## Comparison with Discord

| Feature                 | Discord | Echo | Status                                            |
| ----------------------- | ------- | ---- | ------------------------------------------------- |
| Server invites          | ✅      | ✅   | Matching                                          |
| Post-creation prompt    | ✅      | ✅   | Matching                                          |
| Invite management UI    | ✅      | ✅   | Matching                                          |
| Public/Private channels | ✅      | ✅   | Matching                                          |
| Channel invites         | ✅      | ✅   | Matching                                          |
| Direct member addition  | ✅      | ✅   | Matching                                          |
| Role-based permissions  | ✅      | 🟡   | Partial (RBAC implemented, channel roles pending) |
| Invite analytics        | ✅      | ✅   | Matching                                          |

---

## Technical Implementation

### Backend APIs

**Server Invites:**

- `POST /servers/:id/invites` - Create invite
- `GET /servers/invites/:code` - Get invite details
- `POST /servers/join/:code` - Join via invite
- `DELETE /servers/invites/:code` - Revoke invite
- `GET /servers/:id/invites` - List server invites

**Channel Invites:**

- `POST /channels/:id/invites` - Create channel invite
- `GET /channels/invites/:code` - Get channel invite
- `POST /channels/join/:code` - Join channel via invite
- `DELETE /channels/:id/invites/:code` - Revoke channel invite
- `GET /channels/:id/invites` - List channel invites

**Channel Members:**

- `POST /channels/:id/members` - Add member
- `DELETE /channels/:id/members/:userId` - Remove member
- `GET /channels/:id/members` - List members

### Database Models

```prisma
model ServerInvite {
  id        String    @id @default(cuid())
  code      String    @unique
  serverId  String
  createdBy String
  expiresAt DateTime?
  maxUses   Int?      @default(0) // 0 = unlimited
  uses      Int       @default(0)
  createdAt DateTime  @default(now())
  server    Server    @relation(fields: [serverId], references: [id], onDelete: Cascade)
  creator   User      @relation(fields: [createdBy], references: [id])
}

model Channel {
  id       String          @id @default(cuid())
  name     String
  serverId String
  isPublic Boolean         @default(true)
  members  ChannelMember[]
  invites  ChannelInvite[]
  // ... other fields
}

model ChannelMember {
  id        String   @id @default(cuid())
  userId    String
  channelId String
  joinedAt  DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id])
  channel   Channel  @relation(fields: [channelId], references: [id], onDelete: Cascade)
  @@unique([userId, channelId])
}

model ChannelInvite {
  id        String    @id @default(cuid())
  code      String    @unique
  channelId String
  createdBy String
  expiresAt DateTime?
  maxUses   Int?      @default(0)
  uses      Int       @default(0)
  createdAt DateTime  @default(now())
  channel   Channel   @relation(fields: [channelId], references: [id], onDelete: Cascade)
  creator   User      @relation(fields: [createdBy], references: [id])
}
```

### Access Control Logic

**Server Access:**

- User must be in `Server.members` to access any server features
- Joining via invite automatically adds to `Server.members`

**Public Channel Access:**

- All server members automatically have access
- No additional permission check needed
- Listed in channel sidebar for all members

**Private Channel Access:**

- User must be in both `Server.members` AND `ChannelMember` table
- Backend filters channel list by access
- Frontend displays lock icon and private badge
- Admins can manually add members or create invite links

---

## Migration from Old System

If you had a system without this UX:

1. **Server cards lacked invite buttons** → Now prominent "Invite" button on each card
2. **No post-creation flow** → Now shows toast with invite action
3. **Hidden sidebar button** → Still exists for power users, but not primary method
4. **Confusing UX** → Now matches Discord's intuitive flow

---

## Troubleshooting

### "I can't find the invite button"

**Solution**: Look for the prominent "Invite" button on server cards in `/servers` page. It has a UserPlus icon.

### "Channel invite says I must join server first"

**Explanation**: You need a server invite first. Channel invites only work for existing server members.

**Solution**: Ask the server owner for a server invite link.

### "I created a server but don't know how to invite people"

**Solution**:

1. Look for the success toast after creation (has "Invite People" button)
2. Or go to `/servers` page and click "Invite" on your server card
3. Or hover over server in sidebar and click UserPlus icon

### "My invite link doesn't work"

**Check**:

- Is the invite expired? (check expiry date in invite list)
- Has it reached max uses? (check usage count)
- Was it revoked? (check if it still appears in invite list)

---

## Future Enhancements

- [ ] Temporary invites (expire after 1 hour, 24 hours, etc.)
- [ ] Invite templates (preset configurations)
- [ ] Invite analytics dashboard
- [ ] Role-based channel permissions (instead of member-based)
- [ ] Invite approval workflow (owner must approve joins)
- [ ] Vanity URLs for servers (e.g., `echo.app/join/my-server`)

---

**Last Updated**: December 18, 2025  
**System Version**: 1.0 (Channel Access Control & Invites Complete)
