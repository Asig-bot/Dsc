const {
    SlashCommandBuilder,
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags
} = require('discord.js');

const INACTIVITY_CHANNEL_ID = '1545029046373453885';
const HIATUS_ROLE_NAME = '[-] Hiatus Notice';
const MAX_INACTIVITY_DAYS = 20;

const data = new SlashCommandBuilder()
    .setName('inactivity')
    .setDescription('Request an inactivity notice.')
    .addStringOption(option =>
        option
            .setName('reason')
            .setDescription('Reason for your inactivity.')
            .setRequired(true)
            .setMaxLength(1000)
    );

const processingRequests = new Set();

async function execute(interaction) {
    try {
        await interaction.deferReply({
            flags: MessageFlags.Ephemeral
        });

        if (!interaction.guild) {
            return await interaction.editReply({
                content:
                    'This command can only be used in a server.',
                components: []
            });
        }

        const reason =
            interaction.options.getString('reason');

        if (!reason || !reason.trim()) {
            return await interaction.editReply({
                content:
                    'You must provide a reason.',
                components: []
            });
        }

        const menu =
            new StringSelectMenuBuilder()
                .setCustomId(
                    `inactivity_duration:${interaction.user.id}`
                )
                .setPlaceholder(
                    'Select inactivity duration'
                )
                .addOptions(
                    Array.from(
                        {
                            length:
                                MAX_INACTIVITY_DAYS
                        },
                        (_, index) => {
                            const days =
                                index + 1;

                            return {
                                label:
                                    `${days} day${days === 1 ? '' : 's'}`,

                                value:
                                    String(days),

                                description:
                                    `Request ${days} day${days === 1 ? '' : 's'} of inactivity.`
                            };
                        }
                    )
                );

        const row =
            new ActionRowBuilder()
                .addComponents(menu);

        interaction.client.inactivityReasons ??=
            new Map();

        interaction.client.inactivityReasons.set(
            interaction.user.id,
            {
                reason: reason.trim(),
                createdAt: Date.now()
            }
        );

        await interaction.editReply({
            content:
                'Select how long you will be inactive.',
            components: [row]
        });

    } catch (error) {
        console.error(
            'Inactivity command error:',
            error
        );

        try {
            if (
                interaction.deferred ||
                interaction.replied
            ) {
                await interaction.editReply({
                    content:
                        'There was an error starting your inactivity request.',
                    components: []
                });
            }
        } catch (replyError) {
            console.error(
                'Inactivity error reply failed:',
                replyError
            );
        }
    }
}


async function handleDurationSelect(
    interaction
) {
    try {
        if (!interaction.isStringSelectMenu()) {
            return;
        }

        if (
            !interaction.customId.startsWith(
                'inactivity_duration:'
            )
        ) {
            return;
        }

        /*
        IMPORTANT:
        Acknowledge the dropdown immediately.
        Do NOT wait for Discord API calls first.
        */
        await interaction.deferUpdate();

        const userId =
            interaction.customId.split(':')[1];

        if (
            interaction.user.id !==
            userId
        ) {
            return await interaction.editReply({
                content:
                    'This inactivity selector belongs to another user.',
                components: []
            });
        }

        const days =
            Number(interaction.values?.[0]);

        if (
            !Number.isInteger(days) ||
            days < 1 ||
            days > MAX_INACTIVITY_DAYS
        ) {
            return await interaction.editReply({
                content:
                    `The inactivity period must be between 1 and ${MAX_INACTIVITY_DAYS} days.`,
                components: []
            });
        }

        interaction.client.inactivityReasons ??=
            new Map();

        const stored =
            interaction.client.inactivityReasons.get(
                interaction.user.id
            );

        if (!stored) {
            return await interaction.editReply({
                content:
                    'Your inactivity request expired. Please run /inactivity again.',
                components: []
            });
        }

        if (
            Date.now() -
                stored.createdAt >
            10 * 60 * 1000
        ) {
            interaction.client.inactivityReasons.delete(
                interaction.user.id
            );

            return await interaction.editReply({
                content:
                    'Your inactivity request expired. Please run /inactivity again.',
                components: []
            });
        }

        if (!interaction.guild) {
            return await interaction.editReply({
                content:
                    'This interaction can only be used in a server.',
                components: []
            });
        }

        const requestKey =
            `${interaction.guild.id}:${interaction.user.id}`;

        if (
            processingRequests.has(
                requestKey
            )
        ) {
            return await interaction.editReply({
                content:
                    'Your inactivity request is already being processed.',
                components: []
            });
        }

        processingRequests.add(
            requestKey
        );

        try {
            const requestChannel =
                await interaction.guild.channels
                    .fetch(
                        INACTIVITY_CHANNEL_ID
                    )
                    .catch(error => {
                        console.error(
                            'Could not fetch inactivity channel:',
                            error
                        );

                        return null;
                    });

            if (
                !requestChannel ||
                !requestChannel.isTextBased()
            ) {
                return await interaction.editReply({
                    content:
                        'The inactivity request channel could not be found.',
                    components: []
                });
            }

            const startDate =
                new Date();

            const endDate =
                new Date(
                    startDate.getTime() +
                    days *
                        24 *
                        60 *
                        60 *
                        1000
                );

            const startTimestamp =
                Math.floor(
                    startDate.getTime() /
                        1000
                );

            const endTimestamp =
                Math.floor(
                    endDate.getTime() /
                        1000
                );

            const embed =
                new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle(
                        'Inactivity Request'
                    )
                    .setDescription(
                        `<@${interaction.user.id}> has requested an inactivity notice.`
                    )
                    .addFields(
                        {
                            name:
                                'User',

                            value:
                                `<@${interaction.user.id}>\n` +
                                `\`${interaction.user.username}\`\n` +
                                `\`${interaction.user.id}\``,

                            inline:
                                false
                        },

                        {
                            name:
                                'Reason',

                            value:
                                `> ${stored.reason.slice(
                                    0,
                                    1000
                                )}`,

                            inline:
                                false
                        },

                        {
                            name:
                                'From',

                            value:
                                `<t:${startTimestamp}:F>`,

                            inline:
                                true
                        },

                        {
                            name:
                                'Until',

                            value:
                                `<t:${endTimestamp}:F>`,

                            inline:
                                true
                        },

                        {
                            name:
                                'Duration',

                            value:
                                `${days} day${days === 1 ? '' : 's'}`,

                            inline:
                                true
                        }
                    )
                    .setFooter({
                        text:
                            'Inactivity Requests'
                    })
                    .setTimestamp();

            const acceptButton =
                new ButtonBuilder()
                    .setCustomId(
                        `inactivity_accept:${interaction.user.id}:${startTimestamp}:${endTimestamp}`
                    )
                    .setLabel(
                        'Accept'
                    )
                    .setStyle(
                        ButtonStyle.Success
                    );

            const denyButton =
                new ButtonBuilder()
                    .setCustomId(
                        `inactivity_deny:${interaction.user.id}:${startTimestamp}:${endTimestamp}`
                    )
                    .setLabel(
                        'Deny'
                    )
                    .setStyle(
                        ButtonStyle.Danger
                    );

            const row =
                new ActionRowBuilder()
                    .addComponents(
                        acceptButton,
                        denyButton
                    );

            await requestChannel.send({
                embeds: [embed],
                components: [row]
            });

            interaction.client
                .inactivityReasons
                .delete(
                    interaction.user.id
                );

            await interaction.editReply({
                content:
                    'Your inactivity request has been submitted for review.',
                components: []
            });

        } finally {
            processingRequests.delete(
                requestKey
            );
        }

    } catch (error) {
        console.error(
            'Inactivity duration error:',
            error
        );

        try {
            if (
                interaction.deferred ||
                interaction.replied
            ) {
                await interaction.editReply({
                    content:
                        'There was an error creating your inactivity request.',
                    components: []
                });
            }
        } catch (replyError) {
            console.error(
                'Duration error reply failed:',
                replyError
            );
        }
    }
}


async function handleButton(
    interaction
) {
    try {
        if (!interaction.isButton()) {
            return;
        }

        if (
            !interaction.customId.startsWith(
                'inactivity_'
            )
        ) {
            return;
        }

        const parts =
            interaction.customId.split(':');

        const action =
            parts[0];

        const targetId =
            parts[1];

        const startTimestamp =
            parts[2];

        const endTimestamp =
            parts[3];

        if (
            action !==
                'inactivity_accept' &&
            action !==
                'inactivity_deny'
        ) {
            return;
        }

        if (!interaction.guild) {
            return;
        }

        /*
        Acknowledge button immediately.
        */
        await interaction.deferUpdate();

        const requestKey =
            `${interaction.guild.id}:${interaction.message.id}`;

        if (
            processingRequests.has(
                requestKey
            )
        ) {
            return await interaction.editReply({
                content:
                    'This inactivity request is already being processed.',
                components: []
            });
        }

        processingRequests.add(
            requestKey
        );

        try {
            const member =
                await interaction.guild
                    .members
                    .fetch(targetId)
                    .catch(() => null);

            if (!member) {
                return await interaction.editReply({
                    content:
                        'The requested member is no longer in the server.',
                    components: []
                });
            }

            /*
            ==========================
            DENY
            ==========================
            */

            if (
                action ===
                'inactivity_deny'
            ) {
                const originalEmbed =
                    interaction.message
                        .embeds[0];

                const deniedEmbed =
                    originalEmbed
                        ? EmbedBuilder.from(
                              originalEmbed
                          )
                        : new EmbedBuilder()
                              .setTitle(
                                  'Inactivity Request'
                              );

                deniedEmbed
                    .setColor(
                        0x8B0000
                    )
                    .addFields({
                        name:
                            'Decision',

                        value:
                            `Denied by <@${interaction.user.id}>`,

                        inline:
                            false
                    })
                    .setFooter({
                        text:
                            'Inactivity Requests'
                    });

                await interaction.editReply({
                    embeds: [
                        deniedEmbed
                    ],
                    components: []
                });

                try {
                    await member.send({
                        embeds: [
                            new EmbedBuilder()
                                .setColor(
                                    0x8B0000
                                )
                                .setTitle(
                                    'Inactivity Request Denied'
                                )
                                .setDescription(
                                    `Your inactivity request in ${interaction.guild.name} has been denied.`
                                )
                                .addFields({
                                    name:
                                        'Denied By',

                                    value:
                                        `<@${interaction.user.id}>`,

                                    inline:
                                        false
                                })
                                .setTimestamp()
                        ]
                    });
                } catch {}

                return;
            }

            /*
            ==========================
            ACCEPT
            ==========================
            */

            const hiatusRole =
                interaction.guild
                    .roles
                    .cache
                    .find(
                        role =>
                            role.name ===
                            HIATUS_ROLE_NAME
                    );

            if (!hiatusRole) {
                return await interaction.editReply({
                    content:
                        `The role "${HIATUS_ROLE_NAME}" could not be found.`,
                    components: []
                });
            }

            const botMember =
                interaction.guild
                    .members
                    .me;

            if (
                !botMember ||
                hiatusRole.position >=
                    botMember.roles.highest
                        .position
            ) {
                return await interaction.editReply({
                    content:
                        `I cannot assign "${HIATUS_ROLE_NAME}" because it is above my highest role.`,
                    components: []
                });
            }

            await member.roles.add(
                hiatusRole,
                `Inactivity request approved by ${interaction.user.username}`
            );

            const originalEmbed =
                interaction.message
                    .embeds[0];

            const acceptedEmbed =
                originalEmbed
                    ? EmbedBuilder.from(
                          originalEmbed
                      )
                    : new EmbedBuilder()
                          .setTitle(
                              'Inactivity Request'
                          );

            acceptedEmbed
                .setColor(
                    0x355E3B
                )
                .addFields({
                    name:
                        'Decision',

                    value:
                        `Accepted by <@${interaction.user.id}>`,

                    inline:
                        false
                })
                .setFooter({
                    text:
                        'Inactivity Requests'
                });

            await interaction.editReply({
                embeds: [
                    acceptedEmbed
                ],
                components: []
            });

            try {
                await member.send({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(
                                0x355E3B
                            )
                            .setTitle(
                                'Inactivity Request Accepted'
                            )
                            .setDescription(
                                `Your inactivity request in ${interaction.guild.name} has been accepted.`
                            )
                            .addFields(
                                {
                                    name:
                                        'Approved By',

                                    value:
                                        `<@${interaction.user.id}>`,

                                    inline:
                                        false
                                },

                                {
                                    name:
                                        'Role',

                                    value:
                                        `<@&${hiatusRole.id}>`,

                                    inline:
                                        false
                                },

                                {
                                    name:
                                        'Until',

                                    value:
                                        `<t:${endTimestamp}:F>`,

                                    inline:
                                        false
                                }
                            )
                            .setTimestamp()
                    ]
                });
            } catch {}

        } finally {
            processingRequests.delete(
                requestKey
            );
        }

    } catch (error) {
        console.error(
            'Inactivity button error:',
            error
        );

        try {
            if (
                interaction.deferred ||
                interaction.replied
            ) {
                await interaction.editReply({
                    content:
                        'There was an error processing this inactivity request.',
                    components: []
                });
            }
        } catch (replyError) {
            console.error(
                'Button error reply failed:',
                replyError
            );
        }
    }
}


module.exports = {
    data,
    execute,
    handleDurationSelect,
    handleButton
};