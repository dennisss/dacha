# 54V to 12V Buck Converter

This is a compact high efficiency buck converter PCB used for providing the 12V power for the COM7 router carrier board. This PCB should be able to supply at least 100W at 12V.

This board can be made using any 4-layer PCB stackup with ENIG plating recommended.

Components:

- Coilcraft SER2915H-153KL

- Buck Converter IC: https://www.digikey.com/en/products/detail/texas-instruments/LM5148RGYR/18111287

- Connector going to 54V PSU: https://www.digikey.com/en/products/detail/molex/0430450412/252503

- MOSFET: https://www.digikey.com/en/products/detail/onsemi/NVMFS6H836NLWFT1G/12527428
    - https://www.digikey.com/en/products/detail/onsemi/NVMFS6H836NLT1G/12527032 also good

- TODO: Test using the following as an improved high side mosfet
    - https://www.digikey.com/en/products/detail/onsemi/NVMFS6H858NLT1G/12525486?s=N4IgTCBcDaIHIDUCyAxAygNgBIA4CsOcAMgCoCMA4iALoC%2BQA
