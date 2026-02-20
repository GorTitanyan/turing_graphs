'use client';
import { createTheme } from '@mui/material';
import { Poppins } from 'next/font/google';

const poppins = Poppins({
	weight: ['400', '500', '600', '700'],
	subsets: ['latin'],
	display: 'swap'
});

export const theme = createTheme({
	breakpoints: {
		values: {
			xs: 0,
			sm: 600,
			md: 850,
			lg: 1050,
			xl: 1600
		}
	},
	components: {
		MuiButton: {
			styleOverrides: {
				root: {
					fontFamily: poppins.style.fontFamily,
					textTransform: 'none'
				},
				contained: {
					backgroundColor: '#0072EE',
					fontFamily: poppins.style.fontFamily,
					p: '10px 24px',
					borderRadius: '100px',
					color: '#fff',
					textTransform: 'none',
					boxShadow: 'none'
				},
				outlined: {
					fontFamily: poppins.style.fontFamily
				},
				text: {
					fontFamily: poppins.style.fontFamily
				}
			}
		},
		MuiTabs: {
			styleOverrides: {
				root: {
					fontFamily: poppins.style.fontFamily,
					fontSize: '18px'
				}
			}
		},
		MuiTab: {
			styleOverrides: {
				root: {
					fontFamily: poppins.style.fontFamily,
					textTransform: 'none', // optional: avoid uppercase
					fontSize: '18px'
				}
			}
		},
		MuiTypography: {
			styleOverrides: {
				h1: {
					fontWeight: 700,
					fontSize: '72px',
					lineHeight: '96px',
					fontFamily: poppins.style.fontFamily,
					color: '#09113F',
					'@media (max-width: 1600px)': {
						fontWeight: 650,
						fontSize: '64px',
						lineHeight: '72px'
					},
					'@media (max-width: 1050px)': {
						fontWeight: 600,
						fontSize: '36px',
						lineHeight: '60px'
					},
					'@media (max-width:500px)': {
						fontSize: '22px',
						lineHeight: '32px'
					}
				},
				h2: {
					color: '#09113F',
					fontWeight: 700,
					fontSize: '48px',
					lineHeight: '58px',
					fontFamily: poppins.style.fontFamily,
					'@media (max-width: 1600px)': {
						fontWeight: 650,
						fontSize: '40px',
						lineHeight: '54px'
					},
					'@media (max-width: 1050px)': {
						fontWeight: 600,
						fontSize: '30px',
						lineHeight: '50px'
					},
					'@media (max-width:500px)': {
						fontSize: '26px',
						lineHeight: '32px'
					}
				},
				h3: {
					color: '#09113F',
					fontWeight: 600,
					fontSize: '34px',
					lineHeight: '48px',
					fontFamily: poppins.style.fontFamily,
					'@media (max-width: 1600px)': {
						fontWeight: 650,
						fontSize: '34px',
						lineHeight: '42px'
					},
					'@media (max-width: 1050px)': {
						fontWeight: 650,
						fontSize: '28px',
						lineHeight: '38px'
					},
					'@media (max-width: 500px)': {
						fontWeight: 600,
						fontSize: '23px',
						lineHeight: '38px'
					}
				},
				h4: {
					color: '#09113F',
					fontFamily: poppins.style.fontFamily,
					fontWeight: 600,
					fontSize: '24px',
					lineHeight: '24px',
					'@media (max-width: 1050px)': {
						fontWeight: 600,
						fontSize: '20px'
					}
				},
				h5: {
					color: '#09113F',
					fontFamily: poppins.style.fontFamily,
					fontWeight: 400,
					fontSize: '18px',
					lineHeight: '24px',
					'@media (max-width: 1600px)': {
						fontWeight: 400,
						lineHeight: '24px',
						fontSize: '18px'
					}
				},
				h6: {
					color: '#09113F',
					fontFamily: poppins.style.fontFamily,
					fontWeight: 400,
					fontSize: '16px !important',
					lineHeight: '21px'
				},
				body1: {
					fontFamily: poppins.style.fontFamily,
					fontWeight: 500,
					fontSize: '16px',
					lineHeight: '21px',
					color: '#667085'
				},
				body2: {
					fontFamily: poppins.style.fontFamily,
					fontWeight: 400,
					fontSize: '13px',
					lineHeight: '21px',
					color: '#667085'
				}
			}
		},
		MuiSvgIcon: {
			styleOverrides: {
				fontSizeSmall: { width: '13px' }
			}
		},
		MuiFormHelperText: {
			styleOverrides: {
				root: {
					fontFamily: poppins.style.fontFamily
				}
			}
		},
		MuiTextField: {
			styleOverrides: {
				root: {
					fontFamily: poppins.style.fontFamily
				}
			}
		},
		MuiInputBase: {
			styleOverrides: {
				input: {
					fontFamily: poppins.style.fontFamily
				}
			}
		},
		MuiAlert: {
			styleOverrides: {
				root: {
					fontFamily: poppins.style.fontFamily
				}
			}
		}
	}
});
