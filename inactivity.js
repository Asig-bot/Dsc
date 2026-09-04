const fs = require('fs');
const path = require('path');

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

const DATA_FILE =
    path.join(
        __dirname,
        'inactivity_data.json'
    );


/*
==================================================
PERSISTENT DATA
==================================================
*/

function loadData() {

    try {

        if (!fs.existsSync(DATA_FILE)) {
            return {};
        }

        const raw =
            fs.readFileSync(
                DATA_FILE,
                'utf8'
            );

        return JSON.parse(raw);

    } catch (error) {

        console.error(
            'Could not load inactivity data:',
            error
        );

        return {};

    }
}


function saveData(data) {

    try {

        fs.writeFileSync(
            DATA_FILE,
            JSON.stringify(
                data,
                null,
                4
            )
        );

    } catch (error) {

        console.error(
            'Could not save inactivity data:',
            error
        );

    }
}


const activeInactivities =
    loadData();


/*
==================================================
PROCESSING LOCK
==================================================
*/

const processingRequests =
    new Set();


/*
==================================================
COMMAND
==================================================
*/

const data =
    new SlashCommandBuilder()
        .setName('inactivity')
        .setDescription(
            'Request an inactivity notice.'
        )
        .addStringOption(option =>
            option
                .setName('reason')
                .setDescription(
                    'Reason for your inactivity.'
                )
                .setRequired(true)
                .setMaxLength(1000)
        );


/*
==================================================
EXECUTE /INACTIVITY
==================================================
*/

async function execute(interaction) {

    try {

        await interaction.deferReply({
            flags:
                MessageFlags.Ephemeral
        });


        if (!interaction.guild) {

            return await interaction.editReply({

                content:
                    'This command can only be used in a server.',

                components:
                    []

            });

        }


        const reason =
            interaction.options.getString(
                'reason'
            );


        if (
            !reason ||
            !reason.trim()
        ) {

            return await interaction.editReply({

                content:
                    'You must provide a reason.',

                components:
                    []

            });

        }


        /*
        ==========================================
        DURATION MENU
        ==========================================
        */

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
                .addComponents(
                    menu
                );


        /*
        ==========================================
        STORE TEMPORARY REQUEST
        ==========================================
        */

        interaction.client.inactivityReasons ??=
            new Map();


        interaction.client.inactivityReasons.set(

            interaction.user.id,

            {

                reason:
                    reason.trim(),

                createdAt:
                    Date.now()

            }

        );


        /*
        ==========================================
        SEND MENU
        ==========================================
        */

        await interaction.editReply({

            content:
                'Select how long you will be inactive.',

            components:
                [row]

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

                    components:
                        []

                });

            }

        } catch {}

    }

}


/*
==================================================
HANDLE DURATION SELECT
==================================================
*/

async function handleDurationSelect(
    interaction
) {

    try {

        if (
            !interaction.isStringSelectMenu()
        ) {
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
        ==========================================
        GET USER ID
        ==========================================
        */

        const userId =
            interaction.customId.split(':')[1];


        if (
            interaction.user.id !==
            userId
        ) {

            await interaction.reply({

                content:
                    'This inactivity selector belongs to another user.',

                flags:
                    MessageFlags.Ephemeral

            }).catch(() => {});

            return;

        }


        /*
        ==========================================
        ACKNOWLEDGE IMMEDIATELY
        ==========================================
        */

        try {

            await interaction.deferUpdate();

        } catch (error) {

            if (
                error?.code === 10062
            ) {

                console.warn(
                    'Inactivity duration interaction expired.'
                );

                return;

            }

            throw error;

        }


        /*
        ==========================================
        GET DAYS
        ==========================================
        */

        const days =
            Number(
                interaction.values?.[0]
            );


        if (
            !Number.isInteger(days) ||
            days < 1 ||
            days > MAX_INACTIVITY_DAYS
        ) {

            await interaction.editReply({

                content:
                    `The inactivity period must be between 1 and ${MAX_INACTIVITY_DAYS} days.`,

                components:
                    []

            }).catch(() => {});

            return;

        }


        /*
        ==========================================
        GET STORED REQUEST
        ==========================================
        */

        interaction.client.inactivityReasons ??=
            new Map();


        const stored =
            interaction.client.inactivityReasons.get(
                interaction.user.id
            );


        if (!stored) {

            await interaction.editReply({

                content:
                    'Your inactivity request expired. Please run /inactivity again.',

                components:
                    []

            }).catch(() => {});

            return;

        }


        /*
        ==========================================
        CHECK 10 MINUTE EXPIRATION
        ==========================================
        */

        if (
            Date.now() -
                stored.createdAt >
            10 * 60 * 1000
        ) {

            interaction.client.inactivityReasons.delete(
                interaction.user.id
            );


            await interaction.editReply({

                content:
                    'Your inactivity request expired. Please run /inactivity again.',

                components:
                    []

            }).catch(() => {});

            return;

        }


        if (!interaction.guild) {

            await interaction.editReply({

                content:
                    'This interaction can only be used in a server.',

                components:
                    []

            }).catch(() => {});

            return;

        }


        /*
        ==========================================
        PROCESSING LOCK
        ==========================================
        */

        const requestKey =
            `${interaction.guild.id}:${interaction.user.id}`;


        if (
            processingRequests.has(
                requestKey
            )
        ) {

            await interaction.editReply({

                content:
                    'Your inactivity request is already being processed.',

                components:
                    []

            }).catch(() => {});

            return;

        }


        processingRequests.add(
            requestKey
        );


        try {

            /*
            ==========================================
            FIND CHANNEL
            ==========================================
            */

            const requestChannel =
                await interaction.guild.channels
                    .fetch(
                        INACTIVITY_CHANNEL_ID
                    )
                    .catch(
                        () => null
                    );


            if (
                !requestChannel ||
                !requestChannel.isTextBased()
            ) {

                await interaction.editReply({

                    content:
                        'The inactivity request channel could not be found.',

                    components:
                        []

                }).catch(() => {});

                return;

            }


            /*
            ==========================================
            DATES
            ==========================================
            */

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


            /*
            ==========================================
            EMBED
            ==========================================
            */

            const embed =
                new EmbedBuilder()

                    .setColor(
                        0x355E3B
                    )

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


            /*
            ==========================================
            BUTTONS
            ==========================================
            */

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


            /*
            ==========================================
            SEND REQUEST
            ==========================================
            */

            const requestMessage =
                await requestChannel.send({

                    embeds:
                        [embed],

                    components:
                        [row]

                });


            /*
            ==========================================
            DELETE TEMPORARY REQUEST
            ==========================================
            */

            interaction.client
                .inactivityReasons
                .delete(
                    interaction.user.id
                );


            /*
            ==========================================
            UPDATE USER
            ==========================================
            */

            await interaction.editReply({

                content:
                    'Your inactivity request has been submitted for review.',

                components:
                    []

            }).catch(() => {});


            /*
            ==========================================
            SAVE REQUEST MESSAGE ID
            ==========================================
            */

            /*
            We save the message ID now so that,
            after acceptance, the expiration system
            has a record of the request.
            */

            activeInactivities[
                `${interaction.guild.id}:${interaction.user.id}`
            ] = {

                guildId:
                    interaction.guild.id,

                userId:
                    interaction.user.id,

                days,

                startTimestamp,

                endTimestamp,

                requestMessageId:
                    requestMessage.id,

                status:
                    'pending'

            };


            saveData(
                activeInactivities
            );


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

    }

}


/*
==================================================
HANDLE ACCEPT / DENY
==================================================
*/

async function handleButton(
    interaction
) {

    try {

        if (
            !interaction.isButton()
        ) {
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
            Number(parts[2]);


        const endTimestamp =
            Number(parts[3]);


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
        ==========================================
        ACKNOWLEDGE IMMEDIATELY
        ==========================================
        */

        try {

            await interaction.deferUpdate();

        } catch (error) {

            if (
                error?.code === 10062
            ) {

                console.warn(
                    'Inactivity button interaction expired or was already acknowledged.'
                );

                return;

            }

            throw error;

        }


        /*
        ==========================================
        LOCK THIS REQUEST
        ==========================================
        */

        const requestKey =
            `${interaction.guild.id}:${interaction.message.id}`;


        if (
            processingRequests.has(
                requestKey
            )
        ) {
            return;
        }


        processingRequests.add(
            requestKey
        );


        try {

            /*
            ==========================================
            FIND MEMBER
            ==========================================
            */

            const member =
                await interaction.guild.members
                    .fetch(
                        targetId
                    )
                    .catch(
                        () => null
                    );


            if (!member) {

                await interaction.message.edit({

                    content:
                        'The requested member is no longer in the server.',

                    components:
                        []

                }).catch(() => {});

                return;

            }


            /*
            ==========================================
            DENY
            ==========================================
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


                await interaction.message.edit({

                    embeds:
                        [deniedEmbed],

                    components:
                        []

                });


                /*
                ==========================================
                SAVE DENIAL
                ==========================================
                */

                const key =
                    `${interaction.guild.id}:${targetId}`;


                delete activeInactivities[key];

                saveData(
                    activeInactivities
                );


                /*
                ==========================================
                DM
                ==========================================
                */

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
            ==========================================
            ACCEPT
            ==========================================
            */

            const hiatusRole =
                interaction.guild.roles.cache.find(
                    role =>
                        role.name ===
                        HIATUS_ROLE_NAME
                );


            if (!hiatusRole) {

                await interaction.message.edit({

                    content:
                        `The role "${HIATUS_ROLE_NAME}" could not be found.`,

                    components:
                        []

                }).catch(() => {});

                return;

            }


            /*
            ==========================================
            BOT ROLE HIERARCHY
            ==========================================
            */

            const botMember =
                interaction.guild.members.me;


            if (
                !botMember ||
                hiatusRole.position >=
                    botMember.roles.highest.position
            ) {

                await interaction.message.edit({

                    content:
                        `I cannot assign "${HIATUS_ROLE_NAME}" because it is above my highest role.`,

                    components:
                        []

                }).catch(() => {});

                return;

            }


            /*
            ==========================================
            ADD ROLE
            ==========================================
            */

            await member.roles.add(

                hiatusRole,

                `Inactivity request approved by ${interaction.user.username}`

            );


            /*
            ==========================================
            SAVE ACTIVE INACTIVITY
            ==========================================
            */

            const key =
                `${interaction.guild.id}:${targetId}`;


            activeInactivities[key] = {

                guildId:
                    interaction.guild.id,

                userId:
                    targetId,

                days:
                    Math.max(
                        1,
                        Math.round(
                            (
                                endTimestamp -
                                startTimestamp
                            ) /
                            86400
                        )
                    ),

                startTimestamp,

                endTimestamp,

                requestMessageId:
                    interaction.message.id,

                approvedBy:
                    interaction.user.id,

                status:
                    'active'

            };


            saveData(
                activeInactivities
            );


            /*
            ==========================================
            ACCEPTED EMBED
            ==========================================
            */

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


            await interaction.message.edit({

                embeds:
                    [acceptedEmbed],

                components:
                    []

            });


            /*
            ==========================================
            DM USER
            ==========================================
            */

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

    }

}


/*
==================================================
AUTOMATIC EXPIRATION
==================================================
*/

async function checkExpiredInactivities(
    client
) {

    const now =
        Math.floor(
            Date.now() / 1000
        );


    for (
        const [key, record]
        of Object.entries(
            activeInactivities
        )
    ) {

        if (
            record.status !==
            'active'
        ) {
            continue;
        }


        if (
            record.endTimestamp >
            now
        ) {
            continue;
        }


        try {

            const guild =
                await client.guilds
                    .fetch(
                        record.guildId
                    )
                    .catch(
                        () => null
                    );


            if (!guild) {

                delete activeInactivities[key];

                saveData(
                    activeInactivities
                );

                continue;

            }


            const member =
                await guild.members
                    .fetch(
                        record.userId
                    )
                    .catch(
                        () => null
                    );


            if (!member) {

                delete activeInactivities[key];

                saveData(
                    activeInactivities
                );

                continue;

            }


            const hiatusRole =
                guild.roles.cache.find(
                    role =>
                        role.name ===
                        HIATUS_ROLE_NAME
                );


            if (
                hiatusRole &&
                member.roles.cache.has(
                    hiatusRole.id
                )
            ) {

                await member.roles.remove(

                    hiatusRole,

                    'Inactivity period expired'

                ).catch(error => {

                    console.error(
                        `Could not remove inactivity role from ${record.userId}:`,
                        error
                    );

                });

            }


            /*
            ==========================================
            DM EXPIRATION
            ==========================================
            */

            try {

                await member.send({

                    embeds: [

                        new EmbedBuilder()

                            .setColor(
                                0x355E3B
                            )

                            .setTitle(
                                'Inactivity Period Ended'
                            )

                            .setDescription(
                                `Your inactivity period in ${guild.name} has ended.`
                            )

                            .addFields({

                                name:
                                    'Role',

                                value:
                                    hiatusRole
                                        ? `<@&${hiatusRole.id}>`
                                        : HIATUS_ROLE_NAME,

                                inline:
                                    false

                            })

                            .setTimestamp()

                    ]

                });

            } catch {}


            /*
            ==========================================
            DELETE RECORD
            ==========================================
            */

            delete activeInactivities[key];

            saveData(
                activeInactivities
            );


            console.log(
                `Inactivity expired for ${record.userId} in ${guild.id}.`
            );


        } catch (error) {

            console.error(
                'Inactivity expiration error:',
                error
            );

        }

    }

}


/*
==================================================
START EXPIRATION CHECKER
==================================================
*/

function startExpirationChecker(
    client
) {

    /*
    Check immediately when bot starts.
    */

    checkExpiredInactivities(
        client
    );


    /*
    Then check every minute.
    */

    setInterval(

        () => {

            checkExpiredInactivities(
                client
            );

        },

        60 * 1000

    );

}


/*
==================================================
EXPORTS
==================================================
*/

module.exports = {

    data,

    execute,

    handleDurationSelect,

    handleButton,

    startExpirationChecker

};