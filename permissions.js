const RANKS = [
    'Moderators',
    'Administrators',
    'Community Manager',
    'Head of Management',
    'Co-Founder',
    'Founder'
];

const COMMAND_RANKS = {
    profile: 'Moderators',
    warn: 'Moderators',
    unwarn: 'Moderators',
    viewwarns: 'Moderators',
    timeout: 'Moderators',
    untimeout: 'Moderators',
    purge: 'Moderators',
    lock: 'Moderators',
    unlock: 'Moderators',
    inactivity: 'Moderators',

    marks: 'Administrators',
    ban: 'Administrators',
    unban: 'Administrators',
    kick: 'Administrators',

    history: 'Administrators',
    modlogs: 'Administrators',
    cases: 'Administrators',
    staffhistory: 'Administrators',
    notes: 'Administrators',
    addnote: 'Administrators',
    removenote: 'Administrators'
};

function getMemberRank(member) {
    if (!member || !member.roles) {
        return -1;
    }

    let highestRank = -1;

    for (const role of member.roles.cache.values()) {
        const rankIndex = RANKS.indexOf(role.name);

        if (rankIndex > highestRank) {
            highestRank = rankIndex;
        }
    }

    return highestRank;
}

function hasCommandPermission(member, commandName) {
    const requiredRank =
        COMMAND_RANKS[commandName];

    if (!requiredRank) {
        return true;
    }

    const memberRank =
        getMemberRank(member);

    const requiredRankIndex =
        RANKS.indexOf(requiredRank);

    return (
        memberRank !== -1 &&
        memberRank >= requiredRankIndex
    );
}

function canModerateTarget(moderator, target) {
    const moderatorRank =
        getMemberRank(moderator);

    const targetRank =
        getMemberRank(target);

    if (
        moderatorRank ===
        RANKS.indexOf('Founder')
    ) {
        return true;
    }

    if (targetRank === -1) {
        return true;
    }

    if (moderatorRank === -1) {
        return false;
    }

    return moderatorRank > targetRank;
}

function getRankName(member) {
    const rank =
        getMemberRank(member);

    if (rank === -1) {
        return 'Member';
    }

    return RANKS[rank];
}

module.exports = {
    RANKS,
    COMMAND_RANKS,
    getMemberRank,
    getRankName,
    hasCommandPermission,
    canModerateTarget
};