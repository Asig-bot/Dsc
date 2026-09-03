const RANKS = [
    'Moderator',
    'Administrator',
    'Community Manager',
    'Head of Management',
    'Co-Founder',
    'Founder'
];

const COMMAND_RANKS = {
    profile: 'Moderator',
    warn: 'Moderator',
    unwarn: 'Moderator',
    viewwarns: 'Moderator',
    timeout: 'Moderator',
    untimeout: 'Moderator',
    purge: 'Moderator',

    marks: 'Administrator',
    ban: 'Administrator',
    unban: 'Administrator',
    kick: 'Administrator'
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
    const requiredRank = COMMAND_RANKS[commandName];

    if (!requiredRank) {
        return true;
    }

    const memberRank = getMemberRank(member);
    const requiredRankIndex = RANKS.indexOf(requiredRank);

    return (
        memberRank !== -1 &&
        memberRank >= requiredRankIndex
    );
}

function canModerateTarget(moderator, target) {
    const moderatorRank = getMemberRank(moderator);
    const targetRank = getMemberRank(target);

    // Normal members can be moderated.
    if (targetRank === -1) {
        return true;
    }

    // Someone without a recognized staff rank
    // cannot moderate staff.
    if (moderatorRank === -1) {
        return false;
    }

    // Cannot moderate same rank or higher.
    return moderatorRank > targetRank;
}

function getRankName(member) {
    const rank = getMemberRank(member);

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